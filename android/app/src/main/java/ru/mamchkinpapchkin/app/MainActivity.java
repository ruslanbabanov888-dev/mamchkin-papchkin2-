package ru.mamchkinpapchkin.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(DocumentSaverPlugin.class);
        registerPlugin(PremiumSecureStoragePlugin.class);
        super.onCreate(savedInstanceState);
    }}
