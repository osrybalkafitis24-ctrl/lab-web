// Задача 7 (додаткова): customDebounce — обмеження частоти викликів
(function () {
    "use strict";

    function customDebounce(fn, delay) {
        let timerId = null;
        return function (...args) {
            clearTimeout(timerId);
            timerId = setTimeout(() => {
                fn.apply(this, args);
            }, delay);
        };
    }

    let calls = 0;
    let lastValue = "";
    const debounced = customDebounce((val) => {
        calls += 1;
        lastValue = val;
    }, 50);

    debounced("Р");
    debounced("Ри");
    debounced("Риб");
    debounced("Рибалка");

    setTimeout(() => {
        console.assert(calls === 1, "debounce: із 4 швидких викликів має спрацювати лише 1");
        console.assert(lastValue === "Рибалка", "debounce: передано аргумент останнього виклику");
        console.log("Усі перевірки задач (включно з debounce) успішно виконано.");
    }, 120);
})();
