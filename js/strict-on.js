// Дослідження строгого режиму (З директивою "use strict")
(function () {
    "use strict";

    const logContainer = document.getElementById("strict-on-log");

    function report(label, message) {
        const line = `[СТРОГИЙ] ${label}: ${message}`;
        console.log(line);
        if (logContainer) {
            const li = document.createElement("li");
            li.className = "log-list__item";
            li.textContent = line;
            logContainer.append(li);
        }
    }

    // 1. Присвоєння неоголошеній змінній
    try {
        undeclaredVal = 42;
        report("1. Неоголошена змінна", `Значення = ${undeclaredVal}`);
    } catch (err) {
        report("1. Неоголошена змінна", `${err.name}: ${err.message}`);
    }

    // 2. Значення this у функції, викликаній без об’єкта
    try {
        function getThis() {
            return this;
        }
        const ctx = getThis();
        report("2. Значення this у функції", `this === ${String(ctx)}`);
    } catch (err) {
        report("2. Значення this у функції", `${err.name}: ${err.message}`);
    }

    // 3. Запис у властивість замороженого об’єкта
    try {
        const frozenObj = Object.freeze({ a: 1 });
        frozenObj.a = 2;
        report("3. Запис у заморожений об’єкт", `a = ${frozenObj.a}`);
    } catch (err) {
        report("3. Запис у заморожений об’єкт", `${err.name}: ${err.message}`);
    }

    // 4. Видалення неконфігурованої властивості
    try {
        const deleted = delete Object.prototype;
        report("4. Видалення Object.prototype", `Повернуто ${deleted}`);
    } catch (err) {
        report("4. Видалення Object.prototype", `${err.name}: ${err.message}`);
    }

    // 5. Помилка розбору (перевірка через new Function): інструкція with
    try {
        const fnWith = new Function('"use strict"; with ({ a: 1 }) { return a; }');
        report("5. Parse-time (with)", `Результат = ${fnWith()}`);
    } catch (err) {
        report("5. Parse-time (with)", `${err.name}: ${err.message}`);
    }

    // 6. Помилка розбору (перевірка через new Function): вісімковий літерал 010
    try {
        const fnOctal = new Function('"use strict"; return 010;');
        report("6. Parse-time (літерал 010)", `Результат = ${fnOctal()}`);
    } catch (err) {
        report("6. Parse-time (літерал 010)", `${err.name}: ${err.message}`);
    }

    // 7. Помилка розбору (перевірка через new Function): однакові імена параметрів
    try {
        const fnDup = new Function("a", "a", '"use strict"; return a;');
        report("7. Parse-time (параметри a, a)", `Результат = ${fnDup(1, 2)}`);
    } catch (err) {
        report("7. Parse-time (параметри a, a)", `${err.name}: ${err.message}`);
    }
})();
