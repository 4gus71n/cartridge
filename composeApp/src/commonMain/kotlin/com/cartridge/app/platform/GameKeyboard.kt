package com.cartridge.app.platform

/** Sends synthetic keyboard events into the active game WebView. */
expect object GameKeyboard {
    fun send(key: String, down: Boolean)
}

/** JS that dispatches [key] (a KeyboardOverlay key name) as a keydown/keyup; null if unknown. */
internal fun keyEventJs(key: String, down: Boolean): String? {
    val spec = KEY_SPECS[key] ?: return null
    val type = if (down) "keydown" else "keyup"
    val shift = if (key == "Shift") ", shiftKey: true" else ""
    return "document.dispatchEvent(new KeyboardEvent('$type', {key: '${spec.key}', " +
        "code: '${spec.code}', keyCode: ${spec.keyCode}, which: ${spec.keyCode}, " +
        "bubbles: true, cancelable: true$shift}));"
}

private data class KeySpec(val key: String, val code: String, val keyCode: Int)

private val KEY_SPECS = mapOf(
    "W" to KeySpec("w", "KeyW", 87),
    "A" to KeySpec("a", "KeyA", 65),
    "S" to KeySpec("s", "KeyS", 83),
    "D" to KeySpec("d", "KeyD", 68),
    "ArrowUp" to KeySpec("ArrowUp", "ArrowUp", 38),
    "ArrowDown" to KeySpec("ArrowDown", "ArrowDown", 40),
    "ArrowLeft" to KeySpec("ArrowLeft", "ArrowLeft", 37),
    "ArrowRight" to KeySpec("ArrowRight", "ArrowRight", 39),
    "Z" to KeySpec("z", "KeyZ", 90),
    "X" to KeySpec("x", "KeyX", 88),
    "Space" to KeySpec(" ", "Space", 32),
    "Enter" to KeySpec("Enter", "Enter", 13),
    "Shift" to KeySpec("Shift", "ShiftLeft", 16),
)
