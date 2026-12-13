// Делегування подій, валідація форми (Constraint Validation API) та debounce
(function (global) {
    "use strict";

    const App = (global.App = global.App || {});
    const PHONE_REGEX = /^\+?[\d\s()-]{10,17}$/;
    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    function debounce(fn, delay) {
        let timerId = null;
        return function (...args) {
            clearTimeout(timerId);
            timerId = setTimeout(() => {
                fn.apply(this, args);
            }, delay);
        };
    }

    function validateField(input, errorEl) {
        input.setCustomValidity("");
        const value = input.value.trim();

        if (input.validity.valueMissing || value === "") {
            input.setCustomValidity("Поле є обов’язковим для заповнення.");
        } else if (input.name === "lastName" && (input.validity.tooShort || value.length < 2)) {
            input.setCustomValidity("Введіть щонайменше 2 символи.");
        } else if (input.name === "phone" && !PHONE_REGEX.test(value)) {
            input.setCustomValidity("Введіть коректний номер телефону (наприклад, +380 67 123 45 67).");
        } else if (input.name === "email" && (input.validity.typeMismatch || !EMAIL_REGEX.test(value))) {
            input.setCustomValidity("Введіть коректну адресу електронної пошти.");
        }

        const isValid = input.validity.valid;
        input.setAttribute("aria-invalid", String(!isValid));
        errorEl.textContent = isValid ? "" : input.validationMessage;
        return isValid;
    }

    function validateInlineValues(nameVal, phoneVal, emailVal) {
        if (nameVal.length < 2) {
            return "Прізвище та ім’я має містити щонайменше 2 символи.";
        }
        if (!PHONE_REGEX.test(phoneVal)) {
            return "Некоректний формат телефону (10–17 символів: цифри, +, пробіли, дужки, дефіс).";
        }
        if (!EMAIL_REGEX.test(emailVal)) {
            return "Некоректний формат електронної пошти.";
        }
        return "";
    }

    function bindEvents(refs, actions) {
        const formFields = [
            { input: refs.lastNameInput, error: refs.lastNameError },
            { input: refs.phoneInput, error: refs.phoneError },
            { input: refs.emailInput, error: refs.emailError }
        ];

        // Жива перевірка після виправлення помилки
        formFields.forEach(({ input, error }) => {
            input.addEventListener("input", () => {
                if (input.getAttribute("aria-invalid") === "true") {
                    validateField(input, error);
                }
            });
        });

        // 1. Валідація та додавання нового контакту
        refs.form.addEventListener("submit", (event) => {
            event.preventDefault();
            let firstInvalid = null;

            formFields.forEach(({ input, error }) => {
                const ok = validateField(input, error);
                if (!ok && !firstInvalid) {
                    firstInvalid = input;
                }
            });

            if (firstInvalid) {
                firstInvalid.focus();
                return;
            }

            actions.addContact({
                lastName: refs.lastNameInput.value.trim(),
                phone: refs.phoneInput.value.trim(),
                email: refs.emailInput.value.trim()
            });

            refs.form.reset();
            formFields.forEach(({ input, error }) => {
                input.setCustomValidity("");
                input.setAttribute("aria-invalid", "false");
                error.textContent = "";
            });
            refs.lastNameInput.focus();
        });

        // 2. Делегування подій: єдиний обробник click на контейнері списку
        refs.listContainer.addEventListener("click", (event) => {
            const btn = event.target.closest("button[data-action]");
            if (!btn || !refs.listContainer.contains(btn)) {
                return;
            }
            const card = btn.closest("[data-id]");
            if (!card) {
                return;
            }
            const id = card.dataset.id;

            if (btn.matches('[data-action="delete"]')) {
                actions.deleteContact(id);
            } else if (btn.matches('[data-action="toggle"]')) {
                actions.toggleFavorite(id);
            } else if (btn.matches('[data-action="edit"]')) {
                actions.startEdit(id);
                const editInput = refs.listContainer.querySelector(`[data-id="${id}"] .js-edit-name`);
                if (editInput) {
                    editInput.focus();
                }
            } else if (btn.matches('[data-action="cancel"]')) {
                actions.cancelEdit();
            } else if (btn.matches('[data-action="save"]')) {
                const nameInput = card.querySelector(".js-edit-name");
                const phoneInput = card.querySelector(".js-edit-phone");
                const emailInput = card.querySelector(".js-edit-email");
                const errBox = card.querySelector(".js-edit-error");

                const nameVal = nameInput.value.trim();
                const phoneVal = phoneInput.value.trim();
                const emailVal = emailInput.value.trim();

                const errText = validateInlineValues(nameVal, phoneVal, emailVal);
                if (errText) {
                    errBox.textContent = errText;
                    nameInput.focus();
                    return;
                }

                actions.saveEdit(id, {
                    lastName: nameVal,
                    phone: phoneVal,
                    email: emailVal
                });
            }
        });

        // 3. Пошук через debounce, фільтрація, сортування та керування сховищем
        const debouncedSearch = debounce((value) => {
            actions.setSearch(value);
        }, 250);

        refs.searchInput.addEventListener("input", (event) => {
            debouncedSearch(event.target.value);
        });

        refs.filterSelect.addEventListener("change", (event) => {
            actions.setFilter(event.target.value);
        });

        refs.sortSelect.addEventListener("change", (event) => {
            actions.setSort(event.target.value);
        });

        refs.clearStorageBtn.addEventListener("click", () => {
            actions.clearAll();
        });

        refs.seedDemoBtn.addEventListener("click", () => {
            actions.seedDemoContacts();
        });
    }

    App.events = { debounce, bindEvents };
})(window);
