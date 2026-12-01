const STORAGE_KEY = "gamePlannerCollection";
const OPEN_KEY = "gamePlannerOpenCollection"; 

export function loadCollections() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const collection = JSON.parse(raw ?? "[]");
        return Array.isArray(collection) ? collection : [];
    }
    catch {
        return [];
    }
}

export function saveCollections(collections) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(collections));
        return true;
    }
    catch {
        return false;
    }
}

export function nextId(items) {
    let newId = 1;
    for (const item of items) {
        if (item.id >= newId) {
            newId = item.id + 1;
        }
    }
    return newId;
}

export function nextCollectionId(collections) {
    return nextId(collections);
}

export function saveOpenCollectionId(collectionId) {
    try {
        localStorage.setItem(OPEN_KEY, collectionId);
        return true;
    } catch {
        return false;
    }
}

export function loadOpenCollectionId() {
    try {
        const raw = localStorage.getItem(OPEN_KEY);
        return raw === null ? null : Number(raw);
    } catch {
        return null;
    }
}

const CHAT_KEY = "gamePlannerChat";

export function loadChat() {
    try {
        const messages = JSON.parse(localStorage.getItem(CHAT_KEY) ?? "[]");
        if (!Array.isArray(messages)) return [];
        return messages.filter(message =>
            (message?.role === "user" || message?.role === "model") && typeof message.text === "string");
    }
    catch {
        return [];
    }
}

export function saveChat(messages) {
    try {
        localStorage.setItem(CHAT_KEY, JSON.stringify(messages));
        return true;
    }
    catch {
        return false;
    }
}

export function clearChat() {
    try {
        localStorage.removeItem(CHAT_KEY);
        return true;
    }
    catch {
        return false;
    }
}