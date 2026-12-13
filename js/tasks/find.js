// Задача 4: customFind — власна реалізація Array.prototype.find
(function () {
    "use strict";

    function customFind(array, predicate) {
        for (let i = 0; i < array.length; i++) {
            if (predicate(array[i], i, array)) {
                return array[i];
            }
        }
        return undefined;
    }

    const arr = [
        { id: 1, name: "Іван" },
        { id: 2, name: "Олена" },
        { id: 3, name: "Олена" }
    ];
    const snapshot = JSON.stringify(arr);

    const builtIn = arr.find((item) => item.name === "Олена");
    const custom = customFind(arr, (item) => item.name === "Олена");

    console.assert(custom === builtIn && custom.id === 2, "find: повертає перший відповідний елемент");
    console.assert(customFind(arr, (item) => item.id === 99) === undefined, "find: повертає undefined за відсутності збігу");
    console.assert(JSON.stringify(arr) === snapshot, "find: вхідний масив не змінено");
})();
