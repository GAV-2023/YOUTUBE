import { test, expect } from '@playwright/test';

test.describe('YouTube Summarizer App', () => {
  test.beforeEach(async ({ page }) => {
    // Переход на главную страницу приложения
  });

  test('should load the main page correctly', async ({ page }) => {
    await page.goto('/');

    // Проверяем заголовок
    await expect(page.locator('h1')).toContainText('YT-Summarizer');

    // Проверяем основной заголовок
    await expect(page.locator('h2')).toContainText('Получите суть любого YouTube-видео за секунды');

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
    await page.goto('/');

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
    await page.goto('/');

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
    await page.goto('/');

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
    await page.goto('/');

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
    await page.goto('/');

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

    await page.goto('/');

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
});
