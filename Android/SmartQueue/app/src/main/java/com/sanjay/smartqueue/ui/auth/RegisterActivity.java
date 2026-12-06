
package com.sanjay.smartqueue.ui.auth;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.util.Patterns;
import android.widget.Button;
import android.widget.EditText;
import android.widget.TextView;
import android.widget.Toast;

import com.sanjay.smartqueue.R;

public class RegisterActivity extends Activity {

    private EditText etFullName;
    private EditText etContact;
    private EditText etPassword;
    private EditText etConfirmPassword;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_register);

        etFullName = findViewById(R.id.etFullName);
        etContact = findViewById(R.id.etContact);
        etPassword = findViewById(R.id.etPassword);
        etConfirmPassword = findViewById(R.id.etConfirmPassword);

        Button btnRegister = findViewById(R.id.btnRegister);
        TextView tvLogin = findViewById(R.id.tvLogin);

        btnRegister.setOnClickListener(v -> registerUser());

        tvLogin.setOnClickListener(v -> finish());
    }

    private void registerUser() {

        String fullName = etFullName.getText().toString().trim();
        String contact = etContact.getText().toString().trim();
        String password = etPassword.getText().toString();
        String confirmPassword = etConfirmPassword.getText().toString();

        if (fullName.isEmpty()) {
            etFullName.setError("Please enter your full name");
            etFullName.requestFocus();
            return;
        }

        if (contact.isEmpty()) {
            etContact.setError("Enter your phone number or email");
            etContact.requestFocus();
            return;
        }

        String contactType;

        if (contact.contains("@")) {
            if (!Patterns.EMAIL_ADDRESS.matcher(contact).matches()) {
                etContact.setError("Enter a valid email address");
                etContact.requestFocus();
                return;
            }
            contactType = "EMAIL";

        } else {
            String normalizedPhone = contact.replaceAll("[\\s()\\-]", "");

            if (!normalizedPhone.matches("\\+?[0-9]{7,15}")) {
                etContact.setError("Enter a valid phone number");
                etContact.requestFocus();
                return;
            }

            contact = normalizedPhone;
            contactType = "PHONE";
        }

        if (password.isEmpty()) {
            etPassword.setError("Please enter a password");
            etPassword.requestFocus();
            return;
        }

        if (password.length() < 6) {
            etPassword.setError("Password must be at least 6 characters");
            etPassword.requestFocus();
            return;
        }

        if (confirmPassword.isEmpty()) {
            etConfirmPassword.setError("Please confirm your password");
            etConfirmPassword.requestFocus();
            return;
        }

        if (!password.equals(confirmPassword)) {
            etConfirmPassword.setError("Passwords do not match");
            etConfirmPassword.requestFocus();
            return;
        }

        // OTP verification and account creation will be connected
        // when we implement the backend.

        Toast.makeText(this,
                "Contact type: " + contactType +
                        "\nValidation successful. OTP integration is next.",
                Toast.LENGTH_LONG).show();
    }
}
