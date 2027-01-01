package __PACKAGE__;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private OnBackPressedCallback backCallback;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(FileIntentPlugin.class);
        super.onCreate(savedInstanceState);
        FileIntentPlugin.handleIntent(getIntent());

        // Universal back gesture (left-edge swipe & hardware back) -> ask WebView first
        backCallback = new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView wv = (getBridge() != null) ? getBridge().getWebView() : null;
                if (wv == null) {
                    passBackToSystem();
                    return;
                }
                wv.evaluateJavascript("(function(){return Boolean(window.__vmHandleBack && window.__vmHandleBack());})()", val -> {
                    if (!"true".equals(val)) {
                        runOnUiThread(MainActivity.this::passBackToSystem);
                    }
                });
            }
        };
        getOnBackPressedDispatcher().addCallback(this, backCallback);
    }

    private void passBackToSystem() {
        if (backCallback != null) backCallback.setEnabled(false);
        getOnBackPressedDispatcher().onBackPressed();
        if (backCallback != null) backCallback.setEnabled(true);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        FileIntentPlugin.handleIntent(intent);
    }
}
