package com.example.projectmatchmaker

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.os.Build
import android.widget.Toast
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
                run {
                    val resolver = context.contentResolver
                    val source = if (Build.VERSION.SDK_INT >= 28) {
                        ImageDecoder.decodeBitmap(ImageDecoder.createSource(resolver, uri)) { decoder, info, _ ->
                            val ratio = (640f / maxOf(info.size.width, info.size.height)).coerceAtMost(1f)
                            decoder.setTargetSize((info.size.width * ratio).toInt().coerceAtLeast(1), (info.size.height * ratio).toInt().coerceAtLeast(1))
                            decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                        }
                    } else {
                        val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                        resolver.openInputStream(uri).use { BitmapFactory.decodeStream(it, null, options) }
                        options.inJustDecodeBounds = false
                        options.inSampleSize = 1
                        while (maxOf(options.outWidth, options.outHeight) / options.inSampleSize > 1280) options.inSampleSize *= 2
                        resolver.openInputStream(uri).use { BitmapFactory.decodeStream(it, null, options) }
                    }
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
            }.onSuccess(onPhotoSelected).onFailure {
                Toast.makeText(context, "Не удалось открыть фото. Выберите другое изображение.", Toast.LENGTH_LONG).show()
            }
        }
    }
    return { picker.launch("image/*") }
}
