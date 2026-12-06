
package com.sanjay.smartqueue;

import android.app.Activity;
import android.os.Bundle;
import android.widget.TextView;
import android.widget.Button;
import android.widget.Toast;
import android.content.Intent;
import com.sanjay.smartqueue.ui.scanner.ScannerActivity;
import com.sanjay.smartqueue.ui.profile.ProfileActivity;
import com.sanjay.smartqueue.utils.ProfileManager;

public class MainActivity extends Activity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_dashboard);

        Button btnScanQueue = findViewById(R.id.btnScanQueue);
        TextView btnViewHistory = findViewById(R.id.btnViewHistory);
        TextView btnProfile = findViewById(R.id.btnProfile);

        TextView navHome = findViewById(R.id.navHome);
        TextView navHistory = findViewById(R.id.navHistory);
        TextView navProfile = findViewById(R.id.navProfile);

        btnScanQueue.setOnClickListener(v -> {
            Intent intent = new Intent(MainActivity.this, ScannerActivity.class);
            startActivity(intent);
        });
        btnViewHistory.setOnClickListener(v ->
                Toast.makeText(this,
                        "Queue history is coming next.",
                        Toast.LENGTH_SHORT).show()
        );

        btnProfile.setOnClickListener(v -> {
            Intent intent = new Intent(MainActivity.this, ProfileActivity.class);
            startActivity(intent);
        });

        navProfile.setOnClickListener(v -> {
            Intent intent = new Intent(MainActivity.this, ProfileActivity.class);
            startActivity(intent);
        });

        navHome.setOnClickListener(v -> {
            // Already on Dashboard
        });

        navHistory.setOnClickListener(v ->
                Toast.makeText(this,
                        "History screen is coming next.",
                        Toast.LENGTH_SHORT).show()
        );

    }
}
