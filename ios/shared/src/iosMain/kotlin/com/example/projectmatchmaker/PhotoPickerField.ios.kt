package com.example.projectmatchmaker

import androidx.compose.runtime.Composable
import platform.Foundation.NSData
import platform.PhotosUI.PHPickerConfiguration
import platform.PhotosUI.PHPickerFilter
import platform.PhotosUI.PHPickerResult
import platform.PhotosUI.PHPickerViewController
import platform.PhotosUI.PHPickerViewControllerDelegateProtocol
import platform.UIKit.UIApplication
import platform.UIKit.UIViewController
import platform.darwin.NSObject

private var activePhotoPickerDelegate: PhotoPickerDelegate? = null

private class PhotoPickerDelegate(
    private val onPhotoSelected: (String) -> Unit,
) : NSObject(), PHPickerViewControllerDelegateProtocol {
    override fun picker(
        picker: PHPickerViewController,
        didFinishPicking: List<*>,
    ) {
        picker.dismissViewControllerAnimated(true, completion = null)
        val result = didFinishPicking.firstOrNull() as? PHPickerResult ?: return
        result.itemProvider.loadDataRepresentationForTypeIdentifier("public.image") { data: NSData?, _ ->
            val encoded = data?.base64EncodedStringWithOptions(0u) ?: return@loadDataRepresentationForTypeIdentifier
            onPhotoSelected(encoded)
        }
    }
}

@Composable
internal actual fun rememberPhotoPicker(onPhotoSelected: (String) -> Unit): () -> Unit = {
    val configuration = PHPickerConfiguration()
    configuration.filter = PHPickerFilter.imagesFilter
    configuration.selectionLimit = 1
    val picker = PHPickerViewController(configuration = configuration)
    activePhotoPickerDelegate = PhotoPickerDelegate(onPhotoSelected)
    picker.delegate = activePhotoPickerDelegate
    var controller: UIViewController? = UIApplication.sharedApplication.keyWindow?.rootViewController
    while (controller?.presentedViewController != null) {
        controller = controller?.presentedViewController
    }
    controller?.presentViewController(picker, animated = true, completion = null)
}
