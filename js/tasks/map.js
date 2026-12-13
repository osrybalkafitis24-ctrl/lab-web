// Задача 1: customMap — власна реалізація Array.prototype.map
(function () {
    "use strict";

    function customMap(array, callback) {
        const result = [];
        for (let i = 0; i < array.length; i++) {
            result.push(callback(array[i], i, array));
        }
        return result;
    }

    const arr = [10, 20, 30];
    const snapshot = JSON.stringify(arr);

    const builtIn = arr.map((x, idx) => x + idx);
    const custom = customMap(arr, (x, idx) => x + idx);

    console.assert(custom.length === arr.length, "map: довжина нового масиву має збігатися");
    console.assert(JSON.stringify(custom) === JSON.stringify(builtIn), "map: результат має збігатися з Array.prototype.map");
    console.assert(JSON.stringify(customMap([], (x) => x * 2)) === "[]", "map: коректна робота з порожнім масивом");
    console.assert(JSON.stringify(customMap(["a", "b"], (_, i) => i)) === "[0,1]", "map: індекс передається у callback");
    console.assert(JSON.stringify(arr) === snapshot && custom !== arr, "map: вхідний масив не змінено");
})();
