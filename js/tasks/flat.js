// Задача 5: customFlat(depth) — власна реалізація Array.prototype.flat
(function () {
    "use strict";

    function customFlat(array, depth = 1) {
        const result = [];
        for (let i = 0; i < array.length; i++) {
            const item = array[i];
            if (Array.isArray(item) && depth > 0) {
                const flattened = customFlat(item, depth - 1);
                for (let j = 0; j < flattened.length; j++) {
                    result.push(flattened[j]);
                }
            } else {
                result.push(item);
            }
        }
        return result;
    }

    const arr = [1, [2, [3, [4]]]];
    const snapshot = JSON.stringify(arr);

    console.assert(JSON.stringify(customFlat(arr, 1)) === JSON.stringify(arr.flat(1)), "flat: глибина 1");
    console.assert(JSON.stringify(customFlat(arr, 2)) === JSON.stringify(arr.flat(2)), "flat: глибина 2");
    console.assert(JSON.stringify(customFlat(arr, Infinity)) === JSON.stringify(arr.flat(Infinity)), "flat: глибина Infinity");
    console.assert(JSON.stringify(arr) === snapshot, "flat: вхідна структура не змінена");
})();
