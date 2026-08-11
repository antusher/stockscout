package com.stockscout.research;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Must be registered before the bridge starts, or the web layer's
        // registerPlugin('StockScoutNative') resolves to nothing.
        registerPlugin(StockScoutNativePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
