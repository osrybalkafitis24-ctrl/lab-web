// Задача 2: customFilter — власна реалізація Array.prototype.filter
(function () {
    "use strict";

    function customFilter(array, predicate) {
        const result = [];
        for (let i = 0; i < array.length; i++) {
            if (predicate(array[i], i, array)) {
                result.push(array[i]);
            }
        }
        return result;
    }

    const arr = [1, 2, 3, 4, 5, 6];
    const snapshot = JSON.stringify(arr);

    const builtIn = arr.filter((x) => x % 2 === 0);
    const custom = customFilter(arr, (x) => x % 2 === 0);

    console.assert(JSON.stringify(custom) === JSON.stringify(builtIn), "filter: збіг із вбудованим filter");
    console.assert(JSON.stringify(customFilter(arr, (x) => x > 100)) === "[]", "filter: випадок 'жоден елемент не підходить'");
    console.assert(JSON.stringify(customFilter(arr, (x) => x > 0)) === snapshot, "filter: випадок 'підходять усі'");
    console.assert(JSON.stringify(arr) === snapshot && custom !== arr, "filter: вхідний масив не змінено");
})();
