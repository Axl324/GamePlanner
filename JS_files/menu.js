const menuButton = document.querySelector("#menu-button");
const menuIcon = document.querySelector("#menu-icon");
const menuLabel = document.querySelector("#menu-label");

if (!menuButton || !menuIcon || !menuLabel) {
    throw new Error("Page is missing the menu button");
}

function setMenu(open) {
    document.body.classList.toggle("menu-open", open);
    menuButton.setAttribute("aria-expanded", open ? "true" : "false");
    menuIcon.textContent = open ? "✕" : "☰";
    menuLabel.textContent = open ? "Close" : "Menu";
}

document.body.classList.add("menu-ready");

menuButton.addEventListener("click", () => {
    setMenu(!document.body.classList.contains("menu-open"));
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && document.body.classList.contains("menu-open")) {
        setMenu(false);
        menuButton.focus();
    }
});