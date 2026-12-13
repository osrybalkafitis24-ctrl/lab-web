// Робота з localStorage: збереження, безпечне відновлення та очищення
(function (global) {
    "use strict";

    const STORAGE_KEY = "contacts_lab03_v1";
    const App = (global.App = global.App || {});

    function isValidContact(item) {
        return (
            item !== null &&
            typeof item === "object" &&
            typeof item.id === "string" &&
            typeof item.lastName === "string" &&
            typeof item.phone === "string" &&
            typeof item.email === "string"
        );
    }

    function load() {
        try {
            const raw = global.localStorage.getItem(STORAGE_KEY);
            if (!raw) {
                return [];
            }
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) {
                return [];
            }
            return parsed.filter(isValidContact).map((item) => ({
                id: item.id,
                lastName: item.lastName,
                phone: item.phone,
                email: item.email,
                favorite: Boolean(item.favorite)
            }));
        } catch (err) {
            console.warn("Пошкоджені дані в localStorage, застосовано порожній список:", err.message);
            return [];
        }
    }

    function save(items) {
        try {
            global.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
        } catch (err) {
            console.error("Не вдалося зберегти дані в localStorage:", err.message);
        }
    }

    function clear() {
        try {
            global.localStorage.removeItem(STORAGE_KEY);
        } catch (err) {
            console.error("Не вдалося очистити localStorage:", err.message);
        }
    }

    App.storage = { load, save, clear };
})(window);
