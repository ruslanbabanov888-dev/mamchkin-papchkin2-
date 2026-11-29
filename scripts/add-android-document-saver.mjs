import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const root = process.cwd();
const packagePath = 'ru/mamchkinpapchkin/app';
const javaDir = resolve(root, 'android/app/src/main/java', packagePath);
const activityPath = resolve(javaDir, 'MainActivity.java');
const pluginPath = resolve(javaDir, 'DocumentSaverPlugin.java');

await mkdir(javaDir, { recursive: true });
const plugin = `package ru.mamchkinpapchkin.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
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
        String data = call.getString("data");
        if (data == null || data.isEmpty()) {
            call.reject("Нет данных для сохранения");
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
            String encoded = call.getString("data");
            if (encoded == null) throw new IllegalStateException("Нет данных архива");
            byte[] bytes = Base64.decode(encoded, Base64.DEFAULT);
            try (OutputStream output = getContext().getContentResolver().openOutputStream(uri, "w")) {
                if (output == null) throw new IllegalStateException("Не удалось открыть выбранный файл");
                output.write(bytes);
                output.flush();
            }
            JSObject response = new JSObject();
            response.put("saved", true);
            response.put("uri", uri.toString());
            response.put("bytesWritten", bytes.length);
            call.resolve(response);
        } catch (Exception error) {
            call.reject("Не удалось сохранить файл: " + error.getMessage(), error);
        }
    }
}
`;
await writeFile(pluginPath, plugin, 'utf8');

let activity;
try {
  activity = await readFile(activityPath, 'utf8');
} catch (error) {
  throw new Error('Capacitor MainActivity.java не найден после cap add android: ' + error.message);
}
if (!activity.includes('registerPlugin(DocumentSaverPlugin.class)')) {
  const marker = 'super.onCreate(savedInstanceState);';
  if (activity.includes(marker)) {
    activity = activity.replace(marker, 'registerPlugin(DocumentSaverPlugin.class);\n        ' + marker);
  } else {
    const classMarker = 'public class MainActivity extends BridgeActivity {';
    if (!activity.includes(classMarker)) throw new Error('Не удалось найти класс MainActivity для регистрации плагина');
    if (!activity.includes('import android.os.Bundle;')) {
      activity = activity.replace(/(package [^;]+;)/, '$1\n\nimport android.os.Bundle;');
    }
    activity = activity.replace(classMarker, classMarker + '\n    @Override\n    public void onCreate(Bundle savedInstanceState) {\n        registerPlugin(DocumentSaverPlugin.class);\n        super.onCreate(savedInstanceState);\n    }');
  }
  await writeFile(activityPath, activity, 'utf8');
}
console.log('Android ACTION_CREATE_DOCUMENT bridge installed.');
