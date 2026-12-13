// Задача 6: customDeepClone — глибоке копіювання (Date, Map, undefined, циклічні посилання)
(function () {
    "use strict";

    function customDeepClone(value, seen = new WeakMap()) {
        if (value === null || typeof value !== "object") {
            return value;
        }
        if (seen.has(value)) {
            return seen.get(value);
        }
        if (value instanceof Date) {
            return new Date(value.getTime());
        }
        if (value instanceof RegExp) {
            return new RegExp(value.source, value.flags);
        }
        if (value instanceof Map) {
            const mapClone = new Map();
            seen.set(value, mapClone);
            value.forEach((v, k) => {
                mapClone.set(customDeepClone(k, seen), customDeepClone(v, seen));
            });
            return mapClone;
        }
        if (value instanceof Set) {
            const setClone = new Set();
            seen.set(value, setClone);
            value.forEach((v) => setClone.add(customDeepClone(v, seen)));
            return setClone;
        }

        const clone = Array.isArray(value) ? [] : {};
        seen.set(value, clone);

        const keys = Object.keys(value);
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            clone[key] = customDeepClone(value[key], seen);
        }
        return clone;
    }

    const source = {
        name: "Контакт",
        nested: { city: "Черкаси", tags: ["робота", "ЧДТУ"] },
        created: new Date("2026-12-10T10:00:00Z"),
        meta: new Map([["group", "ПЗ-2304"]]),
        optional: undefined
    };

    const clone = customDeepClone(source);

    console.assert(JSON.stringify(clone) === JSON.stringify(source), "deepClone: рівність рядкових подань");
    console.assert(clone !== source && clone.nested !== source.nested, "deepClone: посилання не збігаються");

    clone.nested.tags.push("нове");
    console.assert(source.nested.tags.length === 2, "deepClone: зміна копії не впливає на оригінал");

    console.assert(
        clone.created instanceof Date &&
        clone.created !== source.created &&
        clone.created.getTime() === source.created.getTime(),
        "deepClone: коректне копіювання Date"
    );
    console.assert(
        clone.meta instanceof Map &&
        clone.meta !== source.meta &&
        clone.meta.get("group") === "ПЗ-2304",
        "deepClone: коректне копіювання Map"
    );
    console.assert(
        Object.prototype.hasOwnProperty.call(clone, "optional") && clone.optional === undefined,
        "deepClone: збереження властивості зі значенням undefined"
    );

    const cyclic = { title: "root" };
    cyclic.self = cyclic;
    const cyclicClone = customDeepClone(cyclic);
    console.assert(cyclicClone !== cyclic && cyclicClone.self === cyclicClone, "deepClone: циклічне посилання");

    if (typeof structuredClone === "function") {
        const nativeClone = structuredClone(source);
        console.assert(
            nativeClone.created.getTime() === clone.created.getTime() &&
            nativeClone.meta.get("group") === clone.meta.get("group"),
            "deepClone: збіг зі structuredClone()"
        );
    }
})();
