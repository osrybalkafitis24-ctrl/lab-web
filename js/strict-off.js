// Дослідження нестрогого режиму (БЕЗ директиви "use strict")
(function () {
    const logContainer = document.getElementById("strict-off-log");

    function report(label, message) {
        const line = `[НЕСТРОГИЙ] ${label}: ${message}`;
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
        report("1. Неоголошена змінна", `Створено window.undeclaredVal = ${window.undeclaredVal}`);
        delete window.undeclaredVal;
    } catch (err) {
        report("1. Неоголошена змінна", `${err.name}: ${err.message}`);
    }

    // 2. Значення this у функції, викликаній без об’єкта
    try {
        function getThis() {
            return this;
        }
        const ctx = getThis();
        report("2. Значення this у функції", ctx === window ? "this === window (глобальний об’єкт)" : String(ctx));
    } catch (err) {
        report("2. Значення this у функції", `${err.name}: ${err.message}`);
    }

    // 3. Запис у властивість замороженого об’єкта
    try {
        const frozenObj = Object.freeze({ a: 1 });
        frozenObj.a = 2;
        report("3. Запис у заморожений об’єкт", `Без помилки; значення залишилося a = ${frozenObj.a}`);
    } catch (err) {
        report("3. Запис у заморожений об’єкт", `${err.name}: ${err.message}`);
    }

    // 4. Видалення неконфігурованої властивості
    try {
        const deleted = delete Object.prototype;
        report("4. Видалення Object.prototype", `Без помилки; повернуто ${deleted}`);
    } catch (err) {
        report("4. Видалення Object.prototype", `${err.name}: ${err.message}`);
    }

    // 5. Помилка розбору (перевірка через new Function): інструкція with
    try {
        const fnWith = new Function("with ({ a: 1 }) { return a; }");
        report("5. Parse-time (with)", `Виконано успішно; результат = ${fnWith()}`);
    } catch (err) {
        report("5. Parse-time (with)", `${err.name}: ${err.message}`);
    }

    // 6. Помилка розбору (перевірка через new Function): вісімковий літерал 010
    try {
        const fnOctal = new Function("return 010;");
        report("6. Parse-time (літерал 010)", `Виконано успішно; результат = ${fnOctal()}`);
    } catch (err) {
        report("6. Parse-time (літерал 010)", `${err.name}: ${err.message}`);
    }

    // 7. Помилка розбору (перевірка через new Function): однакові імена параметрів
    try {
        const fnDup = new Function("a", "a", "return a;");
        report("7. Parse-time (параметри a, a)", `Виконано успішно; результат = ${fnDup(1, 2)}`);
    } catch (err) {
        report("7. Parse-time (параметри a, a)", `${err.name}: ${err.message}`);
    }
})();
