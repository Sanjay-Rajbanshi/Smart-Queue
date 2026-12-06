
package com.sanjay.smartqueue.ui.auth;

import android.app.Activity;
import android.os.Bundle;
import android.widget.Button;
import android.widget.EditText;
import android.widget.TextView;
import android.widget.Toast;

import com.sanjay.smartqueue.R;

public class LoginActivity extends Activity {

    private EditText etEmail, etPassword;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_login);

        etEmail = findViewById(R.id.etEmail);
        etPassword = findViewById(R.id.etPassword);

        Button btnLogin = findViewById(R.id.btnLogin);
        TextView tvRegister = findViewById(R.id.tvRegister);
        TextView tvForgotPassword = findViewById(R.id.tvForgotPassword);

        btnLogin.setOnClickListener(v -> loginUser());

        tvRegister.setOnClickListener(v ->
                Toast.makeText(this,
                        "Registration screen coming next!",
                        Toast.LENGTH_SHORT).show()
        );

        tvForgotPassword.setOnClickListener(v ->
                Toast.makeText(this,
                        "Password recovery coming soon!",
                        Toast.LENGTH_SHORT).show()
        );
    }

    private void loginUser() {

        String email = etEmail.getText().toString().trim();
        String password = etPassword.getText().toString();

        if (email.isEmpty()) {
            etEmail.setError("Please enter your email");
            etEmail.requestFocus();
            return;
        }

        if (password.isEmpty()) {
            etPassword.setError("Please enter your password");
            etPassword.requestFocus();
            return;
        }

        Toast.makeText(this,
                "Authentication will be connected soon!",
                Toast.LENGTH_SHORT).show();
    }
}
