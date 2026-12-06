
package com.sanjay.smartqueue.ui.splash;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

import com.sanjay.smartqueue.MainActivity;
import com.sanjay.smartqueue.R;
import com.sanjay.smartqueue.ui.profile.ProfileActivity;
import com.sanjay.smartqueue.utils.ProfileManager;

public class SplashActivity extends Activity {

    private static final int SPLASH_DELAY = 800;

    private final Handler handler = new Handler(Looper.getMainLooper());

    private final Runnable navigateRunnable = () -> {

        ProfileManager profileManager = new ProfileManager(SplashActivity.this);

        Intent intent;

        if (profileManager.hasProfile()) {

            intent = new Intent(SplashActivity.this, MainActivity.class);

        } else {

            intent = new Intent(SplashActivity.this, ProfileActivity.class);
            intent.putExtra("first_setup", true);
        }

        startActivity(intent);
        finish();
    };
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_splash);

        handler.postDelayed(navigateRunnable, SPLASH_DELAY);
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacks(navigateRunnable);
        super.onDestroy();
    }
}
