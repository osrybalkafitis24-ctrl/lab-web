// Безпечне формування DOM-розмітки (createElement, append, textContent — без innerHTML)
(function (global) {
    "use strict";

    const App = (global.App = global.App || {});

    function createActionButton(text, action, modifierClass) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = modifierClass ? `button ${modifierClass}` : "button";
        btn.dataset.action = action;
        btn.textContent = text;
        return btn;
    }

    function createEditField(labelText, inputClass, type, value) {
        const group = document.createElement("div");
        group.className = "form__group";

        const label = document.createElement("label");
        label.className = "form__label";
        label.textContent = labelText;

        const input = document.createElement("input");
        input.className = `form__input ${inputClass}`;
        input.type = type;
        input.value = value;
        input.setAttribute("aria-label", labelText);

        group.append(label, input);
        return group;
    }

    function buildContactCard(contact, isEditing) {
        const item = document.createElement("article");
        item.className = contact.favorite ? "card card--favorite" : "card";
        item.dataset.id = contact.id;

        const body = document.createElement("div");
        body.className = "card__body";

        if (isEditing) {
            const nameField = createEditField("Прізвище та ім’я", "js-edit-name", "text", contact.lastName);
            const phoneField = createEditField("Телефон", "js-edit-phone", "tel", contact.phone);
            const emailField = createEditField("Електронна пошта", "js-edit-email", "email", contact.email);

            const errorMsg = document.createElement("p");
            errorMsg.className = "form__error js-edit-error";
            errorMsg.setAttribute("role", "alert");

            const actions = document.createElement("div");
            actions.className = "card__actions";
            actions.append(
                createActionButton("Зберегти", "save"),
                createActionButton("Скасувати", "cancel", "button--secondary")
            );

            body.append(nameField, phoneField, emailField, errorMsg, actions);
        } else {
            const title = document.createElement("h2");
            title.className = "card__title";
            title.textContent = contact.lastName;

            const phone = document.createElement("p");
            phone.className = "card__text";
            phone.textContent = `Телефон: ${contact.phone}`;

            const email = document.createElement("p");
            email.className = "card__text";
            email.textContent = `Email: ${contact.email}`;

            const status = document.createElement("p");
            status.className = "card__status";
            status.textContent = contact.favorite ? "Статус: Обраний контакт" : "Статус: Звичайний";

            const actions = document.createElement("div");
            actions.className = "card__actions";
            actions.append(
                createActionButton(
                    contact.favorite ? "Прибрати з обраних" : "В обрані",
                    "toggle",
                    "button--secondary"
                ),
                createActionButton("Редагувати", "edit"),
                createActionButton("Видалити", "delete", "button--danger")
            );

            body.append(title, phone, email, status, actions);
        }

        item.append(body);
        return item;
    }

    function renderList(container, items, editingId) {
        container.replaceChildren();
        if (items.length === 0) {
            const empty = document.createElement("p");
            empty.className = "empty-message";
            empty.textContent = "Контактів за заданими умовами не знайдено. Додайте новий контакт у формі ліворуч.";
            container.append(empty);
            return;
        }
        const nodes = items.map((contact) => buildContactCard(contact, contact.id === editingId));
        container.append(...nodes);
    }

    function renderStats(refs, totalCount, visibleCount, favoritesCount) {
        refs.statTotal.textContent = String(totalCount);
        refs.statVisible.textContent = String(visibleCount);
        refs.statFavorites.textContent = String(favoritesCount);
    }

    App.render = { renderList, renderStats };
})(window);
