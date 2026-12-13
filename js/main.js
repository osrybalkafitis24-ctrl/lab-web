// Точка входу застосунку, керування станом, фільтрація та сортування
(function (global) {
    "use strict";

    const App = (global.App = global.App || {});

    const state = {
        contacts: [],
        search: "",
        filter: "all",
        sort: "asc",
        editingId: null
    };

    let refs = null;

    function generateId() {
        return `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    }

    function getVisibleContacts() {
        const query = state.search.trim().toLowerCase();

        const filtered = state.contacts.filter((contact) => {
            const matchesQuery = contact.lastName.toLowerCase().includes(query);
            const matchesState =
                state.filter === "all" ||
                (state.filter === "favorite" && contact.favorite) ||
                (state.filter === "regular" && !contact.favorite);
            return matchesQuery && matchesState;
        });

        return [...filtered].sort((a, b) => {
            const cmp = a.lastName.localeCompare(b.lastName, "uk");
            return state.sort === "desc" ? -cmp : cmp;
        });
    }

    function updateView() {
        const visible = getVisibleContacts();
        const favoritesCount = state.contacts.filter((c) => c.favorite).length;

        App.render.renderList(refs.listContainer, visible, state.editingId);
        App.render.renderStats(refs, state.contacts.length, visible.length, favoritesCount);
    }

    function persistAndRender() {
        App.storage.save(state.contacts);
        updateView();
    }

    const actions = {
        addContact({ lastName, phone, email }) {
            state.contacts.push({
                id: generateId(),
                lastName,
                phone,
                email,
                favorite: false
            });
            persistAndRender();
        },

        deleteContact(id) {
            state.contacts = state.contacts.filter((c) => c.id !== id);
            if (state.editingId === id) {
                state.editingId = null;
            }
            persistAndRender();
        },

        toggleFavorite(id) {
            state.contacts = state.contacts.map((c) =>
                c.id === id ? { ...c, favorite: !c.favorite } : c
            );
            persistAndRender();
        },

        startEdit(id) {
            state.editingId = id;
            updateView();
        },

        cancelEdit() {
            state.editingId = null;
            updateView();
        },

        saveEdit(id, { lastName, phone, email }) {
            state.contacts = state.contacts.map((c) =>
                c.id === id ? { ...c, lastName, phone, email } : c
            );
            state.editingId = null;
            persistAndRender();
        },

        setSearch(value) {
            state.search = value;
            updateView();
        },

        setFilter(value) {
            state.filter = value;
            updateView();
        },

        setSort(value) {
            state.sort = value;
            updateView();
        },

        clearAll() {
            state.contacts = [];
            state.editingId = null;
            App.storage.clear();
            updateView();
        },

        seedDemoContacts() {
            const demo = [
                {
                    id: generateId() + "_1",
                    lastName: "Коваленко Іван",
                    phone: "+380 67 111 22 33",
                    email: "kovalenko.ivan@example.com",
                    favorite: true
                },
                {
                    id: generateId() + "_2",
                    lastName: "Бондаренко Олена",
                    phone: "+380 50 444 55 66",
                    email: "bondarenko.olena@example.com",
                    favorite: false
                },
                {
                    id: generateId() + "_3",
                    lastName: "Шевченко Андрій",
                    phone: "+380 93 777 88 99",
                    email: "shevchenko.andrii@example.com",
                    favorite: true
                }
            ];
            state.contacts = [...state.contacts, ...demo];
            persistAndRender();
        }
    };

    function init() {
        refs = {
            form: document.getElementById("contact-form"),
            lastNameInput: document.getElementById("contact-lastname"),
            phoneInput: document.getElementById("contact-phone"),
            emailInput: document.getElementById("contact-email"),
            lastNameError: document.getElementById("lastname-error"),
            phoneError: document.getElementById("phone-error"),
            emailError: document.getElementById("email-error"),
            searchInput: document.getElementById("search-input"),
            filterSelect: document.getElementById("filter-select"),
            sortSelect: document.getElementById("sort-select"),
            listContainer: document.getElementById("contacts-list"),
            clearStorageBtn: document.getElementById("clear-storage-btn"),
            seedDemoBtn: document.getElementById("seed-demo-btn"),
            statTotal: document.getElementById("stat-total"),
            statVisible: document.getElementById("stat-visible"),
            statFavorites: document.getElementById("stat-favorites")
        };

        state.contacts = App.storage.load();
        App.events.bindEvents(refs, actions);
        updateView();
    }

    App.state = state;
    App.actions = actions;
    App.init = init;

    init();
})(window);
