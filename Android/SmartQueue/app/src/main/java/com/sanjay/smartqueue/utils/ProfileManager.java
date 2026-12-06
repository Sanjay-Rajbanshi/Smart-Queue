
package com.sanjay.smartqueue.utils;

import android.content.Context;
import android.content.SharedPreferences;

public class ProfileManager {

    private static final String PREF_NAME = "smart_queue_profile";

    private static final String KEY_NAME = "full_name";
    private static final String KEY_CONTACT = "contact";
    private static final String KEY_CONTACT_TYPE = "contact_type";
    private static final String KEY_PROFILE_CREATED = "profile_created";

    private final SharedPreferences preferences;

    public ProfileManager(Context context) {
        preferences = context.getSharedPreferences(
                PREF_NAME,
                Context.MODE_PRIVATE
        );
    }

    public void saveProfile(String name, String contact, String contactType) {
        preferences.edit()
                .putString(KEY_NAME, name)
                .putString(KEY_CONTACT, contact)
                .putString(KEY_CONTACT_TYPE, contactType)
                .putBoolean(KEY_PROFILE_CREATED, true)
                .apply();
    }

    public boolean hasProfile() {
        return preferences.getBoolean(KEY_PROFILE_CREATED, false);
    }

    public String getName() {
        return preferences.getString(KEY_NAME, "");
    }

    public String getContact() {
        return preferences.getString(KEY_CONTACT, "");
    }

    public String getContactType() {
        return preferences.getString(KEY_CONTACT_TYPE, "");
    }
}
