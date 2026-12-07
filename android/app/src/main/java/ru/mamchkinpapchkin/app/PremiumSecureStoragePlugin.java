package ru.mamchkinpapchkin.app;

import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "PremiumSecureStorage")
public class PremiumSecureStoragePlugin extends Plugin {
    private static final String KEY_ALIAS = "mamchkin_premium_device_token_v1";
    private static final String PREFS = "mamchkin_premium_secure_storage";
    private static final String TOKEN_KEY = "device_token";

    private SecretKey getOrCreateKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
        keyStore.load(null);
        if (keyStore.containsAlias(KEY_ALIAS)) {
            return (SecretKey) keyStore.getKey(KEY_ALIAS, null);
        }
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build());
        return generator.generateKey();
    }

    @PluginMethod
    public void setToken(PluginCall call) {
        String token = call.getString("token");
        if (token == null || token.length() < 32 || token.length() > 256) {
            call.reject("Invalid device token");
            return;
        }
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey());
            byte[] encrypted = cipher.doFinal(token.getBytes(StandardCharsets.UTF_8));
            byte[] iv = cipher.getIV();
            byte[] payload = new byte[iv.length + encrypted.length];
            System.arraycopy(iv, 0, payload, 0, iv.length);
            System.arraycopy(encrypted, 0, payload, iv.length, encrypted.length);
            SharedPreferences prefs = getContext().getSharedPreferences(PREFS, 0);
            boolean saved = prefs.edit().putString(TOKEN_KEY, Base64.encodeToString(payload, Base64.NO_WRAP)).commit();
            if (!saved) throw new IllegalStateException("Secure storage write failed");
            JSObject result = new JSObject();
            result.put("saved", true);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Could not save the Premium device token securely", error);
        }
    }

    @PluginMethod
    public void getToken(PluginCall call) {
        try {
            String encoded = getContext().getSharedPreferences(PREFS, 0).getString(TOKEN_KEY, null);
            JSObject result = new JSObject();
            if (encoded == null || encoded.isEmpty()) {
                result.put("linked", false);
                call.resolve(result);
                return;
            }
            byte[] payload = Base64.decode(encoded, Base64.NO_WRAP);
            if (payload.length <= 12) throw new IllegalStateException("Stored token is invalid");
            byte[] iv = new byte[12];
            byte[] encrypted = new byte[payload.length - iv.length];
            System.arraycopy(payload, 0, iv, 0, iv.length);
            System.arraycopy(payload, iv.length, encrypted, 0, encrypted.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), new GCMParameterSpec(128, iv));
            String token = new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
            result.put("linked", true);
            result.put("token", token);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Could not read the Premium device token securely", error);
        }
    }

    @PluginMethod
    public void clearToken(PluginCall call) {
        boolean cleared = getContext().getSharedPreferences(PREFS, 0).edit().remove(TOKEN_KEY).commit();
        if (!cleared) {
            call.reject("Could not clear the Premium device token");
            return;
        }
        JSObject result = new JSObject();
        result.put("cleared", true);
        call.resolve(result);
    }
}
