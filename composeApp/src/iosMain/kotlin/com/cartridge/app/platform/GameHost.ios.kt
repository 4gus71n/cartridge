@file:OptIn(kotlin.experimental.ExperimentalNativeApi::class)

package com.cartridge.app.platform

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.UIKitInteropInteractionMode
import androidx.compose.ui.viewinterop.UIKitInteropProperties
import androidx.compose.ui.viewinterop.UIKitView
import kotlinx.cinterop.ExperimentalForeignApi
import kotlinx.cinterop.ObjCSignatureOverride
import kotlinx.cinterop.readValue
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.contentOrNull
import platform.CoreGraphics.CGRectZero
import platform.Foundation.NSData
import platform.Foundation.NSError
import platform.Foundation.NSHTTPURLResponse
import platform.Foundation.NSURL
import platform.Foundation.NSURLRequest
import platform.Foundation.dataWithContentsOfFile
import platform.UIKit.UIColor
import platform.UIKit.UIScrollViewContentInsetAdjustmentBehavior
import platform.WebKit.WKAudiovisualMediaTypeNone
import platform.WebKit.WKContentWorld
import platform.WebKit.WKFrameInfo
import platform.WebKit.WKNavigation
import platform.WebKit.WKNavigationAction
import platform.WebKit.WKNavigationActionPolicy
import platform.WebKit.WKNavigationDelegateProtocol
import platform.WebKit.WKUIDelegateProtocol
import platform.WebKit.WKURLSchemeHandlerProtocol
import platform.WebKit.WKURLSchemeTaskProtocol
import platform.WebKit.WKUserScript
import platform.WebKit.WKUserScriptInjectionTime
import platform.WebKit.WKWebView
import platform.WebKit.WKWebViewConfiguration
import platform.darwin.NSObject

/**
 * Downloaded games are served from `cartridge://games/<slug>/...` by [GameSchemeHandler]:
 * a fixed origin (localStorage/IndexedDB survive restarts) with real HTTP responses, so
 * fetch/XHR of .wasm/.pck work, unlike file:// URLs.
 */
private const val SCHEME = "cartridge"
private const val BRIDGE_PROMPT = "__cartridge_bridge__"

/**
 * `window.CartridgeNative` for iOS. GAME_BRIDGE_JS (and Godot games) call it synchronously,
 * and WKScriptMessageHandlerWithReply is async, so calls go through prompt(), which WebKit
 * answers synchronously via [GameUiDelegate] (same trick Cordova uses).
 */
private val NATIVE_JS = """
(function () {
  function call(op, k, v) { return prompt('$BRIDGE_PROMPT', JSON.stringify([op, k, v])); }
  window.$GAME_BRIDGE_NATIVE = {
    getItem: function (k) { return call('get', k); },
    setItem: function (k, v) { return call('set', k, v) === '1'; },
    removeItem: function (k) { call('remove', k); },
    keys: function () { return call('keys'); },
    platform: function () { return 'ios'; }
  };
})();
"""

actual fun externalGameUrl(source: GameSource): String? = (source as? GameSource.Remote)?.url

@OptIn(ExperimentalComposeUiApi::class, ExperimentalForeignApi::class)
@Composable
actual fun GameHost(
    source: GameSource,
    slug: String,
    modifier: Modifier,
    desktopMode: Boolean,
    onPageFinished: () -> Unit,
    onError: (String) -> Unit,
) {
    val currentOnPageFinished by rememberUpdatedState(onPageFinished)
    val currentOnError by rememberUpdatedState(onError)

    UIKitView(
        factory = {
            val config = WKWebViewConfiguration().apply {
                setURLSchemeHandler(GameSchemeHandler(), forURLScheme = SCHEME)
                allowsInlineMediaPlayback = true
                mediaTypesRequiringUserActionForPlayback = WKAudiovisualMediaTypeNone
                userContentController.addUserScript(docStart(NATIVE_JS))
                userContentController.addUserScript(docStart(GAME_BRIDGE_JS))
            }
            val delegate = GameDelegate(
                slug = slug,
                allowedHost = (source as? GameSource.Remote)?.allowedHost,
                onFinished = { currentOnPageFinished() },
                onError = { currentOnError(it) },
            )
            HostedWebView(config, delegate).apply {
                if (desktopMode) customUserAgent = DESKTOP_USER_AGENT
                if (kotlin.native.Platform.isDebugBinary) inspectable = true
                backgroundColor = UIColor.blackColor
                opaque = false
                scrollView.scrollEnabled = false
                scrollView.bounces = false
                scrollView.contentInsetAdjustmentBehavior =
                    UIScrollViewContentInsetAdjustmentBehavior.UIScrollViewContentInsetAdjustmentNever
                GameKeyboard.attach(this)
                val url = when (source) {
                    is GameSource.Local -> "$SCHEME://games/${source.entry}"
                    is GameSource.Remote -> source.url
                }
                loadRequest(NSURLRequest(NSURL.URLWithString(url)!!))
            }
        },
        modifier = modifier,
        onRelease = { webView ->
            GameKeyboard.detach(webView)
            // Snapshot IndexedDB into the app's store (GAME_BRIDGE_JS) before tearing down;
            // the completion handler keeps the web view alive until the promise settles.
            webView.callAsyncJavaScript(
                "if (window.__cartridgeFlush) await window.__cartridgeFlush();",
                arguments = emptyMap<Any?, Any?>(),
                inFrame = null,
                inContentWorld = WKContentWorld.pageWorld,
            ) { _, _ ->
                // Only now: the flush writes through the prompt() bridge, which needs the UIDelegate.
                webView.navigationDelegate = null
                webView.UIDelegate = null
                webView.configuration.userContentController.removeAllUserScripts()
            }
            webView.stopLoading()
        },
        // Games need raw touches with no delay; the player has no scrollable parent to share with.
        properties = UIKitInteropProperties(interactionMode = UIKitInteropInteractionMode.NonCooperative),
    )
}

private fun docStart(js: String) = WKUserScript(
    source = js,
    injectionTime = WKUserScriptInjectionTime.WKUserScriptInjectionTimeAtDocumentStart,
    forMainFrameOnly = true,
)

/** Holds its delegate strongly: WKWebView's navigationDelegate/UIDelegate are weak. */
@OptIn(ExperimentalForeignApi::class)
private class HostedWebView(config: WKWebViewConfiguration, private val delegate: GameDelegate) :
    WKWebView(frame = CGRectZero.readValue(), configuration = config) {
    init {
        navigationDelegate = delegate
        UIDelegate = delegate
    }
}

private class GameDelegate(
    private val slug: String,
    private val allowedHost: String?,
    private val onFinished: () -> Unit,
    private val onError: (String) -> Unit,
) : NSObject(), WKNavigationDelegateProtocol, WKUIDelegateProtocol {

    override fun webView(
        webView: WKWebView,
        decidePolicyForNavigationAction: WKNavigationAction,
        decisionHandler: (WKNavigationActionPolicy) -> Unit,
    ) {
        val url = decidePolicyForNavigationAction.request.URL
        val allowed = url?.scheme == SCHEME || url?.absoluteString == "about:blank" ||
            (allowedHost != null && url?.host == allowedHost)
        decisionHandler(
            if (allowed) WKNavigationActionPolicy.WKNavigationActionPolicyAllow
            else WKNavigationActionPolicy.WKNavigationActionPolicyCancel,
        )
    }

    @ObjCSignatureOverride
    override fun webView(webView: WKWebView, didFinishNavigation: WKNavigation?) = onFinished()

    @ObjCSignatureOverride
    override fun webView(webView: WKWebView, didFailProvisionalNavigation: WKNavigation?, withError: NSError) =
        onError(withError.localizedDescription)

    override fun webView(
        webView: WKWebView,
        runJavaScriptTextInputPanelWithPrompt: String,
        defaultText: String?,
        initiatedByFrame: WKFrameInfo,
        completionHandler: (String?) -> Unit,
    ) {
        if (runJavaScriptTextInputPanelWithPrompt != BRIDGE_PROMPT || defaultText == null) {
            return completionHandler(null) // games' own prompt() calls: no dialog, like a dismissed one
        }
        completionHandler(runCatching { bridgeCall(defaultText) }.getOrNull())
    }

    private fun bridgeCall(json: String): String? {
        val args = Json.parseToJsonElement(json).jsonArray
        fun arg(i: Int) = args.getOrNull(i)?.jsonPrimitive?.contentOrNull.orEmpty()
        return when (arg(0)) {
            "get" -> GameBridgeCore.get(slug, arg(1))
            "set" -> if (GameBridgeCore.set(slug, arg(1), arg(2))) "1" else "0"
            "remove" -> null.also { GameBridgeCore.remove(slug, arg(1)) }
            "keys" -> GameBridgeCore.keysJson(slug)
            else -> null
        }
    }
}

/** Serves `cartridge://games/<path>` from [gamesRoot]. */
private class GameSchemeHandler : NSObject(), WKURLSchemeHandlerProtocol {
    @ObjCSignatureOverride
    override fun webView(webView: WKWebView, startURLSchemeTask: WKURLSchemeTaskProtocol) {
        val url = startURLSchemeTask.request.URL ?: return
        val clean = (url.path ?: "").split('/').filter { it.isNotEmpty() && it != "." && it != ".." }
        val data = if (url.host == "games" && clean.isNotEmpty()) {
            NSData.dataWithContentsOfFile(clean.fold(gamesRoot) { p, s -> p / s }.toString())
        } else {
            null
        }
        val response = NSHTTPURLResponse(
            uRL = url,
            statusCode = if (data != null) 200 else 404,
            HTTPVersion = "HTTP/1.1",
            headerFields = mapOf<Any?, Any?>(
                "Content-Type" to mimeTypeOf(clean.lastOrNull().orEmpty()),
                "Content-Length" to (data?.length ?: 0uL).toString(),
                "Cache-Control" to "no-cache",
                "Access-Control-Allow-Origin" to "*",
            ),
        )
        startURLSchemeTask.didReceiveResponse(response)
        data?.let { startURLSchemeTask.didReceiveData(it) }
        startURLSchemeTask.didFinish()
    }

    @ObjCSignatureOverride
    override fun webView(webView: WKWebView, stopURLSchemeTask: WKURLSchemeTaskProtocol) = Unit
}

private const val DESKTOP_USER_AGENT =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 " +
        "(KHTML, like Gecko) Version/17.0 Safari/605.1.15"

private fun mimeTypeOf(name: String): String = when (name.substringAfterLast('.', "").lowercase()) {
    "html", "htm" -> "text/html; charset=utf-8"
    "js", "mjs" -> "text/javascript; charset=utf-8"
    "css" -> "text/css; charset=utf-8"
    "json" -> "application/json; charset=utf-8"
    "wasm" -> "application/wasm"
    "png" -> "image/png"
    "jpg", "jpeg" -> "image/jpeg"
    "gif" -> "image/gif"
    "svg" -> "image/svg+xml"
    "webp" -> "image/webp"
    "mp3" -> "audio/mpeg"
    "ogg", "oga" -> "audio/ogg"
    "wav" -> "audio/wav"
    "m4a" -> "audio/mp4"
    "ttf" -> "font/ttf"
    "otf" -> "font/otf"
    "woff" -> "font/woff"
    "woff2" -> "font/woff2"
    "txt", "md" -> "text/plain; charset=utf-8"
    else -> "application/octet-stream"
}
