
package com.sanjay.smartqueue.ui.profile;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.util.Patterns;
import android.widget.Button;
import android.widget.EditText;
import android.widget.TextView;
import android.widget.Toast;

import com.sanjay.smartqueue.R;
import com.sanjay.smartqueue.utils.ProfileManager;

public class ProfileActivity extends Activity {

    private EditText etFullName;
    private EditText etContact;
    private TextView tvProfileTitle;
    private Button btnSaveProfile;

    private ProfileManager profileManager;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_profile);

        profileManager = new ProfileManager(this);

        etFullName = findViewById(R.id.etFullName);
        etContact = findViewById(R.id.etContact);
        tvProfileTitle = findViewById(R.id.tvProfileTitle);
        btnSaveProfile = findViewById(R.id.btnSaveProfile);

        loadExistingProfile();
        boolean isFirstSetup = getIntent().getBooleanExtra("first_setup", false);

        btnSaveProfile.setOnClickListener(v -> saveProfile());
    }

    private void loadExistingProfile() {

        if (profileManager.hasProfile()) {

            tvProfileTitle.setText("Edit Your Profile");
            btnSaveProfile.setText("Save Changes");

            etFullName.setText(profileManager.getName());
            etContact.setText(profileManager.getContact());

        } else {

            tvProfileTitle.setText("Create Your Profile");
            btnSaveProfile.setText("Continue");
        }
    }

    private void saveProfile() {

        String name = etFullName.getText().toString().trim();
        String contact = etContact.getText().toString().trim();

        if (name.isEmpty()) {
            etFullName.setError("Please enter your full name");
            etFullName.requestFocus();
            return;
        }

        if (contact.isEmpty()) {
            etContact.setError("Please enter your phone number or email");
            etContact.requestFocus();
            return;
        }

        String contactType;

        if (Patterns.EMAIL_ADDRESS.matcher(contact).matches()) {

            contactType = "EMAIL";

        } else if (contact.matches("^\\+?[0-9]{7,15}$")) {

            contactType = "PHONE";

        } else {

            etContact.setError("Enter a valid phone number or email");
            etContact.requestFocus();
            return;
        }

        profileManager.saveProfile(name, contact, contactType);

        Toast.makeText(
                this,
                "Profile saved successfully!",
                Toast.LENGTH_SHORT
        ).show();

        if (getIntent().getBooleanExtra("first_setup", false)) {

            Intent intent = new Intent(this, com.sanjay.smartqueue.MainActivity.class);
            startActivity(intent);
        }

        finish();
    }
}
