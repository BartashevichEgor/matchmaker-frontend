package com.example.projectmatchmaker

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalContext
import java.io.ByteArrayOutputStream

@Composable
internal actual fun rememberPhotoPicker(onPhotoSelected: (String) -> Unit): () -> Unit {
    val context = LocalContext.current
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) {
            runCatching {
                context.contentResolver.openInputStream(uri).use { input ->
                    requireNotNull(input) { "Не удалось открыть выбранное изображение" }
                    val source = BitmapFactory.decodeStream(input)
                    requireNotNull(source) { "Не удалось прочитать изображение" }
                    val maxSide = maxOf(source.width, source.height)
                    val scaled = if (maxSide > 640) {
                        val ratio = 640f / maxSide
                        Bitmap.createScaledBitmap(
                            source,
                            (source.width * ratio).toInt().coerceAtLeast(1),
                            (source.height * ratio).toInt().coerceAtLeast(1),
                            true,
                        )
                    } else source
                    ByteArrayOutputStream().use { output ->
                        scaled.compress(Bitmap.CompressFormat.JPEG, 82, output)
                        Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
                    }
                }
            }.onSuccess(onPhotoSelected)
        }
    }
    return { picker.launch("image/*") }
}
