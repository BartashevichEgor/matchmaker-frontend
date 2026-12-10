package com.example.projectmatchmaker

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.BorderStroke
import androidx.compose.material3.ButtonDefaults
import org.jetbrains.compose.resources.painterResource
import projectmatchmaker.shared.generated.resources.Res
import projectmatchmaker.shared.generated.resources.icon_camera

@Composable
internal expect fun rememberPhotoPicker(onPhotoSelected: (String) -> Unit): () -> Unit

@Composable
internal fun ProfilePhotoContent(onPhotoSelected: (String) -> Unit, onCancel: () -> Unit) {
    val pickPhoto = rememberPhotoPicker(onPhotoSelected)
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val tablet = maxWidth >= 600.dp
        val inset = if (tablet) 12.dp else 26.dp
        val shape = RoundedCornerShape(24.dp)
        Column(
            Modifier.fillMaxSize().padding(horizontal = inset).background(CardBgColor, shape).padding(24.dp),
            horizontalAlignment = if (tablet) Alignment.CenterHorizontally else Alignment.Start,
        ) {
            Column(
                Modifier.widthIn(max = if (tablet) 432.dp else 342.dp).fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                Text("Фото профиля", color = TextDarkColor, fontSize = 24.sp, lineHeight = 35.sp, fontWeight = FontWeight.SemiBold)
                Box(Modifier.fillMaxWidth().background(InputBgColor, RoundedCornerShape(16.dp))) {
                    Canvas(Modifier.matchParentSize()) {
                        drawRoundRect(
                            BorderColor,
                            cornerRadius = CornerRadius(16.dp.toPx()),
                            style = Stroke(1.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(6.dp.toPx(), 4.dp.toPx()))),
                        )
                    }
                    Column(
                        Modifier.fillMaxWidth().padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Image(painterResource(Res.drawable.icon_camera), null, Modifier.size(64.dp))
                        Text("JPG или PNG, до 5 МБ", color = MutedTextColor, fontSize = 12.sp, lineHeight = 17.sp)
                    }
                }
                PrimaryButton("Выбрать фото с устройства", pickPhoto)
                OutlinedButton(
                    onClick = onCancel,
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    colors = ButtonDefaults.outlinedButtonColors(containerColor = InputBgColor, contentColor = PrimaryButtonColor),
                    border = BorderStroke(1.dp, BorderColor),
                    shape = RoundedCornerShape(12.dp),
                ) {
                    Text("Отмена", fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}
