import { loadCollections, saveCollections, nextId, loadOpenCollectionId } from "./storage.js";

const nameHeading = document.querySelector("#collection-name");
const typeText = document.querySelector("#collection-type");
const descriptionText = document.querySelector("#collection-description");
const statGames = document.querySelector("#stat-games");
const statSessions = document.querySelector("#stat-sessions");
const statHours = document.querySelector("#stat-hours");
const gamesStatus = document.querySelector("#games-status");
const gameList = document.querySelector("#game-list");
const sessionsStatus = document.querySelector("#sessions-status");
const sessionList = document.querySelector("#session-list");

if (!nameHeading || !typeText || !descriptionText || !statGames || !statSessions || !statHours || !gamesStatus || !gameList || !sessionsStatus || !sessionList) {
    throw new Error("Collection page is missing a required element");
}


const state = {
    collectionId: loadOpenCollectionId(),
    collection: null,
    removingGameId: null,
    editingSessionId: null,
    deletingSessionId: null,
    gameMessage: null,
    gamesNote: null,
    sessionsNote: null
};


function gamesOf(collection) {
    return Array.isArray(collection.games) ? collection.games : [];
}

function sessionsOf(collection) {
    return Array.isArray(collection.sessions) ? collection.sessions : [];
}

function plural(count, word) {
    return count + " " + word + (count === 1 ? "" : "s");
}

function totalHours(sessions) {
    let total = 0;
    for (const session of sessions) {
        total += Number(session.hours) || 0;
    }
    return total;
}

function findOpenCollection(collections) {
    return collections.find(collection => collection.id === state.collectionId);
}

function changeCollection(change) {
    const collections = loadCollections();
    const collection = findOpenCollection(collections);

    if (!collection) {
        state.collection = null;
        return false;
    }

    collection.games = gamesOf(collection);
    collection.sessions = sessionsOf(collection);
    change(collection);

    if (!saveCollections(collections)) {
        return false;
    }

    state.collection = collection;
    return true;
}

function sortSessions(sessions) {
    return [...sessions].sort((a, b) => {
        if (a.date === b.date) {
            return a.id > b.id ? -1 : 1;
        }
        return a.date > b.date ? -1 : 1;
    });
}

function createButton(text, className, type) {
    const button = document.createElement("button");
    button.className = className;
    button.type = type;
    button.textContent = text;
    return button;
}

function createField(labelText, inputId, name, type, value) {
    const field = document.createElement("div");
    field.className = "field";

    const label = document.createElement("label");
    label.setAttribute("for", inputId);
    label.textContent = labelText;

    const input = document.createElement("input");
    input.id = inputId;
    input.name = name;
    input.type = type;
    if (value !== undefined) {
        input.setAttribute("value", value);
    }

    field.append(label, input);
    return field;
}

function createSessionFields(idPrefix, session) {
    const grid = document.createElement("div");
    grid.className = "form-grid";

    const dateField = createField("Date", idPrefix + "-date", "date", "date", session ? session.date : undefined);
    dateField.querySelector("input").setAttribute("required", "");

    const hoursField = createField("Hours played", idPrefix + "-hours", "hours", "number", session ? session.hours : undefined);
    const hoursInput = hoursField.querySelector("input");
    hoursInput.setAttribute("required", "");
    hoursInput.setAttribute("min", "1");
    hoursInput.setAttribute("max", "24");
    hoursInput.setAttribute("step", "0.5");

    const notesField = createField("Notes or progress", idPrefix + "-notes", "notes", "text", session ? session.notes : undefined);

    grid.append(dateField, hoursField, notesField);
    return grid;
}

function createSessionForm(game) {
    const details = document.createElement("details");
    details.className = "log-session";

    const summary = document.createElement("summary");
    summary.className = "button button-outline";
    summary.textContent = "Log a session";

    const form = document.createElement("form");
    form.className = "session-form";
    form.dataset.sessionForm = game.id;

    form.append(
        createSessionFields("game-" + game.id, null),
        createButton("Save session", "button", "submit")
    );

    details.append(summary, form);
    return details;
}

function createRemoveConfirm(game, sessionCount) {
    const box = document.createElement("div");
    box.className = "collection-confirm";

    const question = document.createElement("p");
    question.textContent = sessionCount === 0 ? "Remove \"" + game.name + "\" from this collection?" : "Remove \"" + game.name + "\" and its " + plural(sessionCount, "session") + "?";

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const yes = createButton("Yes, remove", "button button-danger button-small", "button");
    yes.dataset.confirmRemove = game.id;

    const no = createButton("Cancel", "button button-outline button-small", "button");
    no.dataset.cancelRemove = "";

    actions.append(yes, no);
    box.append(question, actions);
    return box;
}



function createGameCard(game, sessions) {
    const card = document.createElement("article");
    card.className = "game-card";
    card.dataset.gameId = game.id;

    if (game.image) {
        const cover = document.createElement("img");
        cover.className = "game-cover";
        cover.src = game.image;
        cover.width = 600;
        cover.height = 338;
        cover.alt = "Cover of " + game.name;
        card.append(cover);
    }

    const gameSessions = sessions.filter(session => session.gameId === game.id);

    const title = document.createElement("h3");
    title.textContent = game.name;

    const meta = document.createElement("p");
    meta.className = "game-meta";
    meta.textContent = plural(gameSessions.length, "session") + " · " + plural(totalHours(gameSessions), "hour") + " played";

    card.append(title, meta);

    if (state.removingGameId === game.id) {
        card.append(createRemoveConfirm(game, gameSessions.length));
    } else {
        const remove = createButton("Remove game", "button button-danger", "button");
        remove.dataset.removeGame = game.id;
        card.append(createSessionForm(game), remove);
    }

    if (state.gameMessage && state.gameMessage.gameId === game.id) {
        const message = document.createElement("p");
        message.className = "hint";
        message.textContent = state.gameMessage.text;
        card.append(message);
    }

    return card;
}



function createSessionEditForm(session) {
    const form = document.createElement("form");
    form.className = "session-form";
    form.dataset.sessionEditForm = session.id;

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const cancel = createButton("Cancel", "button button-outline button-small", "button");
    cancel.dataset.cancelSessionEdit = "";

    actions.append(createButton("Save changes", "button button-small", "submit"), cancel);
    form.append(createSessionFields("session-" + session.id, session), actions);
    return form;
}

function createSession(session) {
    const item = document.createElement("li");
    item.className = "session";
    item.dataset.sessionId = session.id;

    const game = document.createElement("p");
    game.className = "session-game";
    game.textContent = session.gameName;

    if (state.editingSessionId === session.id) {
        item.append(game, createSessionEditForm(session));
        return item;
    }

    const date = document.createElement("p");
    date.className = "label";
    date.textContent = session.date;

    const details = document.createElement("p");
    details.textContent = session.notes
        ? plural(session.hours, "hour") + " · " + session.notes
        : plural(session.hours, "hour");

    item.append(date, game, details);

    const actions = document.createElement("div");
    actions.className = "card-actions";

    if (state.deletingSessionId === session.id) {
        const question = document.createElement("p");
        question.textContent = "Delete this session?";

        const yes = createButton("Yes, delete", "button button-danger button-small", "button");
        yes.dataset.confirmSessionDelete = session.id;

        const no = createButton("Cancel", "button button-outline button-small", "button");
        no.dataset.cancelSessionDelete = "";

        actions.append(yes, no);
        item.append(question, actions);
    } else {
        const edit = createButton("Edit", "button button-outline button-small", "button");
        edit.dataset.editSession = session.id;

        const remove = createButton("Delete", "button button-danger button-small", "button");
        remove.dataset.deleteSession = session.id;

        actions.append(edit, remove);
        item.append(actions);
    }

    return item;
}

function renderNotFound() {
    nameHeading.textContent = "Collection not found";
    typeText.textContent = "";
    descriptionText.textContent = "This collection does not exist any more. ";

    const link = document.createElement("a");
    link.href = "Library.html";
    link.textContent = "Choose one in My Library";
    descriptionText.append(link);

    statGames.textContent = "0";
    statSessions.textContent = "0";
    statHours.textContent = "0";
    gamesStatus.textContent = "There are no games to show.";
    sessionsStatus.textContent = "There are no sessions to show.";
}

function render() {
    gameList.textContent = "";
    sessionList.textContent = "";

    if (!state.collection) {
        renderNotFound();
        return;
    }

    const collection = state.collection;
    const games = gamesOf(collection);
    const sessions = sessionsOf(collection);

    nameHeading.textContent = collection.name;
    typeText.textContent = collection.type;
    descriptionText.textContent = collection.description ?? "";

    statGames.textContent = games.length;
    statSessions.textContent = sessions.length;
    statHours.textContent = totalHours(sessions);

    if (games.length === 0) {
        gamesStatus.textContent = state.gamesNote
            ? state.gamesNote + " No games in this collection yet."
            : "No games in this collection yet.";
    } else {
        gamesStatus.textContent = state.gamesNote ?? "Use \"Log a session\" on a game to save the time you played.";
        gameList.append(...games.map(game => createGameCard(game, sessions)));
    }

    if (sessions.length === 0) {
        sessionsStatus.textContent = state.sessionsNote ? state.sessionsNote + " No sessions logged yet." : "No sessions logged yet. Use \"Log a session\" on any game.";
    } else {
        sessionsStatus.textContent = state.sessionsNote ?? "Newest sessions first.";
        sessionList.append(...sortSessions(sessions).map(createSession));
    }
}


function logSession(gameId, data) {
    let gameName = "";

    const saved = changeCollection(collection => {
        const game = collection.games.find(savedGame => savedGame.id === gameId);
        if (!game) return;
        gameName = game.name;

        const newSession = {
            id: nextId(collection.sessions),
            gameId: gameId,
            gameName: game.name,
            date: data.date,
            hours: Number(data.hours),
            notes: data.notes
        };
        collection.sessions = [...collection.sessions, newSession];
    });

    state.gamesNote = null;
    state.sessionsNote = null;
    state.gameMessage = {
        gameId: gameId,
        text: saved && gameName !== "" ? "Session saved." : "The session could not be saved."
    };
    render();
}


function removeGame(gameId) {
    let gameName = "";

    const saved = changeCollection(collection => {
        const game = collection.games.find(savedGame => savedGame.id === gameId);
        gameName = game ? game.name : "";
        collection.games = collection.games.filter(savedGame => savedGame.id !== gameId);
        collection.sessions = collection.sessions.filter(session => session.gameId !== gameId);
    });

    state.removingGameId = null;
    state.gameMessage = null;
    state.sessionsNote = null;
    state.gamesNote = saved ? "\"" + gameName + "\" was removed." : "The game could not be removed.";
    render();
}

function saveSessionEdit(sessionId, data) {
    const saved = changeCollection(collection => {
        const session = collection.sessions.find(savedSession => savedSession.id === sessionId);
        if (!session) return;
        session.date = data.date;
        session.hours = Number(data.hours);
        session.notes = data.notes;
    });

    state.editingSessionId = null;
    state.sessionsNote = saved ? "Session updated." : "The changes could not be saved.";
    render();
}

function deleteSession(sessionId) {
    const saved = changeCollection(collection => {
        collection.sessions = collection.sessions.filter(session => session.id !== sessionId);
    });

    state.deletingSessionId = null;
    state.sessionsNote = saved ? "Session deleted." : "The session could not be deleted.";
    render();
}


gameList.addEventListener("click", (event) => {
    const removeButton = event.target.closest("[data-remove-game]");
    if (removeButton && gameList.contains(removeButton)) {
        state.removingGameId = Number(removeButton.dataset.removeGame);
        state.gameMessage = null;
        state.gamesNote = null;
        render();
        return;
    }

    const confirmButton = event.target.closest("[data-confirm-remove]");
    if (confirmButton && gameList.contains(confirmButton)) {
        removeGame(Number(confirmButton.dataset.confirmRemove));
        return;
    }

    const cancelButton = event.target.closest("[data-cancel-remove]");
    if (cancelButton && gameList.contains(cancelButton)) {
        state.removingGameId = null;
        render();
    }
});

gameList.addEventListener("submit", (event) => {
    const form = event.target.closest("[data-session-form]");
    if (!form || !gameList.contains(form)) return;
    if (!form.reportValidity()) return;

    event.preventDefault();
    logSession(Number(form.dataset.sessionForm), Object.fromEntries(new FormData(form)));
});

sessionList.addEventListener("click", (event) => {
    const editButton = event.target.closest("[data-edit-session]");
    if (editButton && sessionList.contains(editButton)) {
        state.editingSessionId = Number(editButton.dataset.editSession);
        state.deletingSessionId = null;
        state.sessionsNote = null;
        state.gameMessage = null;
        render();
        return;
    }

    const cancelEditButton = event.target.closest("[data-cancel-session-edit]");
    if (cancelEditButton && sessionList.contains(cancelEditButton)) {
        state.editingSessionId = null;
        render();
        return;
    }

    const deleteButton = event.target.closest("[data-delete-session]");
    if (deleteButton && sessionList.contains(deleteButton)) {
        state.deletingSessionId = Number(deleteButton.dataset.deleteSession);
        state.editingSessionId = null;
        state.sessionsNote = null;
        state.gameMessage = null;
        render();
        return;
    }

    const confirmButton = event.target.closest("[data-confirm-session-delete]");
    if (confirmButton && sessionList.contains(confirmButton)) {
        deleteSession(Number(confirmButton.dataset.confirmSessionDelete));
        return;
    }

    const cancelDeleteButton = event.target.closest("[data-cancel-session-delete]");
    if (cancelDeleteButton && sessionList.contains(cancelDeleteButton)) {
        state.deletingSessionId = null;
        render();
    }
});

sessionList.addEventListener("submit", (event) => {
    const form = event.target.closest("[data-session-edit-form]");
    if (!form || !sessionList.contains(form)) return;
    if (!form.reportValidity()) return;

    event.preventDefault();
    saveSessionEdit(Number(form.dataset.sessionEditForm), Object.fromEntries(new FormData(form)));
});


state.collection = findOpenCollection(loadCollections()) ?? null;
render();