package com.example.svsn;

import android.os.Bundle;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.appcompat.app.AppCompatActivity;

/**
 * Optimized MainActivity for S.V.S.N Siddhartha Portal.
 * Uses a full-featured WebView to load the high-performance, beautiful React + Tailwind + Lucide web portal
 * with 100% correct visual styling, custom charts, and smooth animations.
 */
public class MainActivity extends AppCompatActivity {
    private WebView webView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        // Bind full-screen web views
        webView = findViewById(R.id.webview);

        // Configure high-performance web properties
        WebSettings webSettings = webView.getSettings();
        
        // 1. Enable JavaScript execution for React, Recharts, and Tailwind
        webSettings.setJavaScriptEnabled(true);
        
        // 2. Enable DOM storage so localStorage works perfectly for keeping session/grades state
        webSettings.setDomStorageEnabled(true);
        
        // 3. Optimize viewings
        webSettings.setUseWideViewPort(true);
        webSettings.setLoadWithOverviewMode(true);
        webSettings.setSupportZoom(true);
        webSettings.setBuiltInZoomControls(true);
        webSettings.setDisplayZoomControls(false);

        // Allow file access for local assets rendering
        webSettings.setAllowFileAccess(true);
        webSettings.setAllowFileAccessFromFileURLs(true);
        webSettings.setAllowUniversalAccessFromFileURLs(true);
        
        // Configure standard layout behavior inside the native wrapper
        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(new WebChromeClient());

        // Load the local standalone assets web app
        webView.loadUrl("file:///android_asset/index.html");
    }

    /**
     * Intercept back click so that users navigate backward inside the web portal pages
     * instead of instantly closing the Android Application session.
     */
    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
