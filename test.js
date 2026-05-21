const interpretNavConfig = require('./interpretNavConfig');

async function runTests() {
  let passed = 0;
  let failed = 0;

  async function test(name, config, input, expected) {
    try {
      const result = await interpretNavConfig(config, input);
      if (result === expected) {
        console.log(`✅ ${name}`);
        passed++;
      } else {
        console.log(`❌ ${name}`);
        console.log(`   Ожидается: ${expected}`);
        console.log(`   Получено: ${result}`);
        failed++;
      }
    } catch (error) {
      console.log(`❌ ${name} — ошибка: ${error.message}`);
      failed++;
    }
  }

  console.log('🚀 Запуск тестов интерпретатора навигации\n');

  await test('Тест 1: Базовое совпадение',
    { pathRules: [{ pattern: "users[id]", destination: "/pages/user.html" }], errorPath: "/pages/error.html" },
    "users/abc-01", "/pages/user.html");

  await test('Тест 2: Опциональный параметр',
    { pathRules: [{ pattern: "archive[year][month?]", destination: "/pages/archive.html" }], errorPath: "/pages/error.html" },
    "archive/2024", "/pages/archive.html");

  await test('Тест 3: Лишний сегмент',
    { pathRules: [{ pattern: "a[b?]", destination: "/ok" }], errorPath: "/err" },
    "a/b/c", "/err");

  await test('Тест 4: Подстановка {param}',
    { pathRules: [{ pattern: "post[id]/comment[cid]", destination: "/view/{id}/{cid}" }], errorPath: "/error" },
    "post/123/comment/456", "/view/123/456");

  await test('Тест 5: Игнорирование регистра',
    { pathRules: [{ pattern: "search[query~]", destination: "/results?q={query}" }], errorPath: "/error" },
    "search/Hello-WORLD", "/results?q=hello-world");

  await test('Тест 6: Redirect',
    { pathRules: [
        { pattern: "old[id]", redirect: "new/{id}" },
        { pattern: "new[id]", destination: "/page/{id}" }
      ], errorPath: "/error" },
    "old/789", "/page/789");

  await test('Тест 7: Processors',
    { pathRules: [
        { pattern: "legacy[path]", processors: [(path, params) => `modern/${params.path}`] },
        { pattern: "modern[path]", destination: "/mapped/{path}" }
      ], errorPath: "/error" },
    "legacy/users", "/mapped/users");

  await test('Тест 8: Нет правила',
    { pathRules: [{ pattern: "admin[page]", destination: "/admin" }], errorPath: "/404" },
    "public/home", "/404");

  await test('Тест 9: Циклический redirect',
    { pathRules: [{ pattern: "loop[id]", redirect: "loop/{id}" }], errorPath: "/break" },
    "loop/test", "/break");

  await test('Тест 10: Пустой конфиг',
    { pathRules: [], errorPath: "/empty" },
    "any/path", "/empty");

  try {
    const result = await interpretNavConfig(null, "test");
    if (result === '/error') { console.log('✅ Тест 11: Null конфиг'); passed++; }
    else { console.log('❌ Тест 11: Null конфиг'); failed++; }
  } catch (e) { console.log('✅ Тест 11: Null конфиг (исключение обработано)'); passed++; }

  await test('Тест 12: Путь с ведущим слэшем',
    { pathRules: [{ pattern: "api[version]/users[id]", destination: "/api/{version}/users/{id}" }], errorPath: "/error" },
    "/api/v1/users/42", "/api/v1/users/42");

  console.log('\n' + '='.repeat(50));
  console.log(`✅ Пройдено: ${passed}`);
  console.log(`❌ Провалено: ${failed}`);
  console.log(`📊 Результат: ${passed}/${passed + failed}`);
  console.log('='.repeat(50));
}

runTests().catch(console.error);