package ru.mamchkinpapchkin.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;

@CapacitorPlugin(name = "DocumentSaver")
public class DocumentSaverPlugin extends Plugin {
    @PluginMethod
    public void saveFile(PluginCall call) {
        String fileName = call.getString("fileName");
        if (fileName == null || fileName.isEmpty()) fileName = "Семейная-книга.zip";
        String mimeType = call.getString("mimeType");
        if (mimeType == null || mimeType.isEmpty()) mimeType = "application/zip";
        String sourceUri = call.getString("sourceUri");
        long expectedBytes = call.getData().optLong("expectedBytes", -1);
        if (sourceUri == null || sourceUri.isEmpty() || expectedBytes <= 0) {
            call.reject("Нет подготовленного файла для сохранения");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(mimeType);
        intent.putExtra(Intent.EXTRA_TITLE, fileName);
        startActivityForResult(call, intent, "handleSaveResult");
    }

    @ActivityCallback
    private void handleSaveResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("Сохранение отменено пользователем");
            return;
        }
        Uri uri = result.getData().getData();
        if (uri == null) {
            call.reject("Системный диалог не вернул файл");
            return;
        }
        try {
            Uri source = Uri.parse(call.getString("sourceUri"));
            long expectedBytes = call.getData().optLong("expectedBytes", -1);
            InputStream input;
            if ("file".equals(source.getScheme())) {
                input = new FileInputStream(new File(source.getPath()));
            } else {
                input = getContext().getContentResolver().openInputStream(source);
            }
            if (input == null) throw new IllegalStateException("Не удалось открыть подготовленный архив");
            long bytesWritten = 0;
            try (InputStream sourceStream = input;
                 OutputStream output = getContext().getContentResolver().openOutputStream(uri, "w")) {
                if (output == null) throw new IllegalStateException("Не удалось открыть выбранный файл");
                byte[] buffer = new byte[64 * 1024];
                int count;
                while ((count = sourceStream.read(buffer)) != -1) {
                    output.write(buffer, 0, count);
                    bytesWritten += count;
                }
                output.flush();
            }
            if (bytesWritten != expectedBytes) {
                throw new IllegalStateException("Размер сохранённого файла не совпадает с исходным");
            }
            JSObject response = new JSObject();
            response.put("saved", true);
            response.put("uri", uri.toString());
            response.put("bytesWritten", bytesWritten);
            call.resolve(response);
        } catch (Exception error) {
            call.reject("Не удалось сохранить файл: " + error.getMessage(), error);
        }
    }
}
