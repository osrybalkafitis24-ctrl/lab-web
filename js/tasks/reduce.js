// Задача 3: customReduce — власна реалізація Array.prototype.reduce
(function () {
    "use strict";

    function customReduce(array, callback, initialValue) {
        const hasInitial = arguments.length >= 3;
        if (array.length === 0 && !hasInitial) {
            throw new TypeError("Reduce of empty array with no initial value");
        }
        let accumulator = hasInitial ? initialValue : array[0];
        let startIndex = hasInitial ? 0 : 1;

        for (let i = startIndex; i < array.length; i++) {
            accumulator = callback(accumulator, array[i], i, array);
        }
        return accumulator;
    }

    const arr = [1, 2, 3, 4];
    const snapshot = JSON.stringify(arr);

    const sumBuiltIn = arr.reduce((acc, x) => acc + x, 10);
    const sumCustom = customReduce(arr, (acc, x) => acc + x, 10);

    const noInitBuiltIn = arr.reduce((acc, x) => acc + x);
    const noInitCustom = customReduce(arr, (acc, x) => acc + x);

    console.assert(sumCustom === sumBuiltIn, "reduce: збіг із початковим значенням");
    console.assert(noInitCustom === noInitBuiltIn, "reduce: збіг без початкового значення");
    console.assert(customReduce([], (acc, x) => acc + x, 5) === 5, "reduce: порожній масив із початковим значенням");

    let emptyThrew = false;
    try {
        customReduce([], (acc, x) => acc + x);
    } catch (err) {
        emptyThrew = err instanceof TypeError;
    }
    console.assert(emptyThrew, "reduce: порожній масив без початкового значення викидає TypeError");
    console.assert(JSON.stringify(arr) === snapshot, "reduce: вхідний масив не змінено");
})();
