package com.html2apk.custom

import android.content.ContentValues
import android.content.Context
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.Toast
import java.io.File

object CustomBridge {

    @JvmStatic
    fun attach(webView: WebView, context: Context) {
        webView.addJavascriptInterface(object {

            @JavascriptInterface
            fun saveBase64(base64: String, fileName: String, mime: String): Boolean {
                return try {
                    val bytes = Base64.decode(base64, Base64.DEFAULT)
                    val safeName = fileName.replace(Regex("[\\\\/:*?\"<>|]"), "_")
                    val safeMime = if (mime.isBlank()) "application/octet-stream" else mime

                    val isVideo = safeMime.startsWith("video/")
                    val isImage = safeMime.startsWith("image/")
                    val isCsv = safeMime.contains("csv") || safeName.endsWith(".csv", true)

                    val savedPath = when {
                        Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && (isVideo || isImage) -> {
                            val resolver = context.contentResolver
                            val values = ContentValues().apply {
                                put(MediaStore.MediaColumns.DISPLAY_NAME, safeName)
                                put(MediaStore.MediaColumns.MIME_TYPE, safeMime)
                                if (isVideo) {
                                    put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/RISE")
                                } else {
                                    put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/RISE")
                                }
                                put(MediaStore.MediaColumns.IS_PENDING, 1)
                            }
                            val collection = if (isVideo) {
                                MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                            } else {
                                MediaStore.Images.Media.EXTERNAL_CONTENT_URI
                            }
                            val uri = resolver.insert(collection, values)
                                ?: throw IllegalStateException("MediaStore insert failed")
                            resolver.openOutputStream(uri)?.use { it.write(bytes) }
                                ?: throw IllegalStateException("openOutputStream failed")
                            values.clear()
                            values.put(MediaStore.MediaColumns.IS_PENDING, 0)
                            resolver.update(uri, values, null, null)
                            if (isVideo) "Movies/RISE/$safeName" else "Pictures/RISE/$safeName"
                        }
                        else -> {
                            val baseDir = if (isCsv) {
                                Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                            } else if (isVideo) {
                                Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MOVIES)
                            } else {
                                Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES)
                            }
                            val dir = File(baseDir, "RISE")
                            if (!dir.exists()) dir.mkdirs()
                            val file = File(dir, safeName)
                            file.writeBytes(bytes)
                            file.absolutePath
                        }
                    }

                    android.os.Handler(android.os.Looper.getMainLooper()).post {
                        Toast.makeText(context, "已保存: $savedPath", Toast.LENGTH_LONG).show()
                    }
                    true
                } catch (e: Exception) {
                    e.printStackTrace()
                    android.os.Handler(android.os.Looper.getMainLooper()).post {
                        Toast.makeText(context, "保存失败: ${e.message}", Toast.LENGTH_LONG).show()
                    }
                    false
                }
            }

            @JavascriptInterface
            fun saveSettings(json: String): Boolean {
                return try {
                    File(context.filesDir, "rise_settings.json").writeText(json, Charsets.UTF_8)
                    true
                } catch (e: Exception) {
                    e.printStackTrace()
                    false
                }
            }

            @JavascriptInterface
            fun loadSettings(): String {
                return try {
                    val f = File(context.filesDir, "rise_settings.json")
                    if (f.exists()) f.readText(Charsets.UTF_8) else ""
                } catch (e: Exception) {
                    ""
                }
            }

        }, "CustomNative")
    }
}