import { test, expect } from '@playwright/test';

// Helper functions for authentication
async function signIn(page: any, email: string = 'ooo.gros@yandex.ru', password: string = '1234567890') {
  // Go to home page
  await page.goto('/');

  // Wait for auth state to load
  await page.waitForLoadState('networkidle');

  // Click login button if not already authenticated
  const loginButton = page.locator('button:has-text("Войти")').or(page.locator('text=Войти').locator('xpath=ancestor::button'));
  if (await loginButton.isVisible()) {
    await loginButton.click();
  }

  // If login form appears, fill it out
  if (await page.locator('input[type="email"]').isVisible()) {
    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill(password);

    const submitLoginButton = page.locator('button[type="submit"]:has-text("Войти")');
    await submitLoginButton.click();

    // Wait for redirect and loading
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000); // Allow auth state to update
  }
}

async function signOut(page: any) {
  const logoutButton = page.locator('button:has-text("Выйти")').or(page.locator('button:has-text("Выйти из аккаунта")'));
  if (await logoutButton.isVisible()) {
    await logoutButton.click();
    await page.waitForTimeout(1000);
  }
}

test.describe('YouTube Summarizer App', () => {
  test.beforeEach(async ({ page }) => {
    // Sign out any existing user to test from clean state
    await signOut(page);
  });

  test('should load the main page correctly', async ({ page }) => {
    // Sign in first to access main page
    await signIn(page);

    // Ждем загрузки страницы
    await page.waitForLoadState('networkidle');

    // Проверяем основной заголовок страницы (он в h2)
    await expect(page.locator('h2')).toContainText('Получите суть любого YouTube-видео за секунды');

    // Проверяем что есть заголовок в header
    await expect(page.locator('text=YT-Summarizer')).toBeVisible();

    // Проверяем поле ввода
    await expect(page.locator('input[type="url"]')).toBeVisible();

    // Проверяем кнопку
    await expect(page.locator('button[type="submit"]')).toContainText('Создать краткое содержание');
  });

  test('should show empty state initially', async ({ page }) => {
    await page.goto('/');

    // Проверяем, что результат не отображается
    await expect(page.locator('text=Краткое содержание')).not.toBeVisible();

    // Проверяем подсказку для ввода
    await expect(page.locator('text=Вставьте ссылку на YouTube-видео для начала')).toBeVisible();
  });

  test('should validate URL input', async ({ page }) => {
    // Sign in first
    await signIn(page);

    const input = page.locator('input[type="url"]');
    const submitButton = page.locator('button[type="submit"]');

    // Проверяем, что кнопка изначально активна
    await expect(submitButton).not.toBeDisabled();

    // Вводим корректную ссылку
    await input.fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');

    // Проверяем, что кнопка остается активной
    await expect(submitButton).not.toBeDisabled();

    // Очищаем поле и вводим некорректную ссылку
    await input.fill('');
    await expect(submitButton).not.toBeDisabled(); // Проверка валидации происходит на клиенте
  });

  test('should show loading state during API call', async ({ page }) => {
    // Sign in first
    await signIn(page);

    const input = page.locator('input[type="url"]');
    const submitButton = page.locator('button[type="submit"]');

    // Мокаем API вызов для имитации загрузки
    await page.route('**/api/summarize', async route => {
      // Задержка в 2 секунды для имитации API вызова
      await new Promise(resolve => setTimeout(resolve, 2000));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          summary: '# Тестовое содержание\n\nЭто тестовое содержание для проверки отображения markdown текста.'
        })
      });
    });

    // Вводим URL и нажимаем кнопку
    await input.fill('https://www.youtube.com/watch?v=test');
    await submitButton.click();

    // Проверяем состояние загрузки
    await expect(page.locator('text=Обработка...')).toBeVisible();
    await expect(submitButton).toBeDisabled();

    // Ждем завершения загрузки
    await expect(page.locator('text=Краткое содержание')).toBeVisible();
  });

  test('should display summary result correctly', async ({ page }) => {
    // Sign in first
    await signIn(page);

    const input = page.locator('input[type="url"]');
    const submitButton = page.locator('button[type="submit"]');

    // Мокаем успешный ответ API
    await page.route('**/api/summarize', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          summary: `# Основные моменты\n\n- Первый важный пункт\n- Второй важный пункт\n\n**Ключевой вывод:** Это тестируется markdown форматирование.`
        })
      });
    });

    // Вводим URL и получаем результат
    await input.fill('https://www.youtube.com/watch?v=test');
    await submitButton.click();

    // Проверяем отображение результата
    await expect(page.locator('text=Краткое содержание')).toBeVisible();

    // Проверяем наличие кнопки копирования
    await expect(page.locator('text=Копировать текст')).toBeVisible();

    // Проверяем содержимое резюме
    await expect(page.locator('text=Первый важный пункт')).toBeVisible();
  });

  test('should handle API errors gracefully', async ({ page }) => {
    // Sign in first
    await signIn(page);

    const input = page.locator('input[type="url"]');
    const submitButton = page.locator('button[type="submit"]');

    // Мокаем ошибку API
    await page.route('**/api/summarize', async route => {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Неверный URL видео'
        })
      });
    });

    // Вводим URL и получаем ошибку
    await input.fill('https://invalid-url.com');
    await submitButton.click();

    // Проверяем отображение ошибки
    await expect(page.locator('text=Ошибка')).toBeVisible();
    await expect(page.locator('text=Неверный URL видео')).toBeVisible();

    // Проверяем, что результат не отображается
    await expect(page.locator('text=Краткое содержание')).not.toBeVisible();
  });

  test('should allow copying summary text', async ({ page }) => {
    // Sign in first
    await signIn(page);

    const input = page.locator('input[type="url"]');
    const submitButton = page.locator('button[type="submit"]');

    // Мокаем успешный ответ
    await page.route('**/api/summarize', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          summary: 'Тестовое содержание для копирования'
        })
      });
    });

    // Получаем результат
    await input.fill('https://www.youtube.com/watch?v=test');
    await submitButton.click();

    // Ждем загрузки результата
    await expect(page.locator('text=Копировать текст')).toBeVisible();

    // Проверяем начальное состояние кнопки копирования
    await expect(page.locator('text=Копировать текст')).toBeVisible();

    // Мокаем clipboard API
    await page.evaluate(() => {
      Object.assign(navigator, {
        clipboard: {
          writeText: async (text: string) => {
            // Mock implementation
          }
        }
      });
    });

    // Нажимаем кнопку копирования
    await page.locator('button:has-text("Копировать текст")').click();

    // Проверяем состояние после копирования
    await expect(page.locator('text=Скопировано')).toBeVisible();
  });

  test('should work on mobile viewport', async ({ page }) => {
    // Устанавливаем мобильный viewport
    await page.setViewportSize({ width: 375, height: 667 });

    // Sign in first to access main page
    await signIn(page);

    // Проверяем адаптивный дизайн
    await expect(page.locator('h2')).toContainText('Получите суть любого YouTube-видео за секунды');

    // Проверяем, что форма доступна на мобильном
    await expect(page.locator('input[type="url"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
  });

  test('should prevent multiple form submissions', async ({ page }) => {
    await page.goto('/');

    const input = page.locator('input[type="url"]');
    const submitButton = page.locator('button[type="submit"]');

    // Мокаем медленный API вызов
    await page.route('**/api/summarize', async route => {
      await new Promise(resolve => setTimeout(resolve, 3000));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ summary: 'Тест' })
      });
    });

    // Вводим URL и отправляем форму
    await input.fill('https://www.youtube.com/watch?v=test');
    await submitButton.click();

    // Проверяем, что кнопка сразу становится disabled
    await expect(submitButton).toBeDisabled();

    // Попытка повторного клика во время обработки
    await submitButton.click();

    // Кнопка должна остаться disabled
    await expect(submitButton).toBeDisabled();
  });

  test('should display user attempts counter after login', async ({ page }) => {
    await page.goto('/');

    // Нажимаем кнопку входа
    const loginButton = page.locator('button:has-text("Войти")');
    await expect(loginButton).toBeVisible();
    await loginButton.click();

    // Ждем загрузки формы входа
    await expect(page.locator('input[type="email"]')).toBeVisible();

    // Вводим учетные данные
    await page.locator('input[type="email"]').fill('ooo.gros@yandex.ru');
    await page.locator('input[type="password"]').fill('1234567890');

    // Нажимаем кнопку входа
    const submitLoginButton = page.locator('button[type="submit"]:has-text("Войти")');
    await expect(submitLoginButton).toBeVisible();
    await submitLoginButton.click();

    // Ждем перенаправления на главную страницу и загрузки пользовательских данных
    await expect(page.locator('h1')).toContainText('YT-Summarizer');

    // Даем время на загрузку данных пользователя (API вызовы)
    await page.waitForTimeout(2000);

    // Проверяем отображение счетчика попыток - он должен быть видимым и содержать число
    const attemptsBadge = page.locator('text=бесплатных анализов');
    await expect(attemptsBadge).toBeVisible();

    // Проверяем, что в бейдже есть число (остаток попыток)
    const attemptsText = await attemptsBadge.textContent();
    expect(attemptsText).toContain('бесплатных анализов');

    // Извлекаем число попыток и проверяем, что оно является числом
    const attemptsNumber = parseInt(attemptsText?.replace(' бесплатных анализов', '') || '0');
    expect(attemptsNumber).toBeGreaterThanOrEqual(0);
    expect(attemptsNumber).toBeLessThanOrEqual(5);
  });

  test('should sign out user when logout button is clicked', async ({ page }) => {
    await page.goto('/');

    // Мокаем Supabase auth
    await page.addInitScript(() => {
      window.localStorage.setItem('supabase.auth.token', JSON.stringify({
        access_token: 'test-token',
        refresh_token: 'test-refresh',
        user: {
          id: 'test-user-id',
          email: 'test@example.com',
          user_metadata: {
            name: 'Test User'
          }
        }
      }));
    });

    // Мокаем API вызовы
    await page.route('**/auth/v1/user', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: {
            id: 'test-user-id',
            email: 'test@example.com',
            user_metadata: {
              name: 'Test User'
            }
          }
        })
      });
    });

    await page.route('**/api/user-attempts', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          attemptsRemaining: 3
        })
      });
    });

    await page.route('**/auth/v1/logout', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true })
      });
    });

    await page.reload();

    // Ждем загрузки авторизованного состояния
    await expect(page.locator('text=3 бесплатных анализов')).toBeVisible();

    // Нажимаем кнопку выхода
    const logoutButton = page.locator('button:has-text("Выйти")').or(page.locator('button:has-text("Выйти из аккаунта")'));
    await expect(logoutButton).toBeVisible();
    await logoutButton.click();

    // Мокаем последующий вызов auth/v1/user для проверки выхода
    await page.route('**/auth/v1/user', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({})
      });
    });

    await page.reload();

    // Проверяем, что пользователь вышел (нет кнопки выхода и счетчика)
    await expect(page.locator('button:has-text("Выйти")')).not.toBeVisible();
    await expect(page.locator('text=бесплатных анализов')).not.toBeVisible();
  });
});
