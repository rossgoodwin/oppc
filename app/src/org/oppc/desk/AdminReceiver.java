package org.oppc.desk;

import android.app.admin.DeviceAdminReceiver;
import android.content.ComponentName;
import android.content.Context;

/**
 * The device-admin hook. It does nothing by itself; once the phone makes this
 * app its device owner (docs/SETUP.md), MainActivity uses it to lock the phone
 * to the desk and make the desk the home screen.
 */
public class AdminReceiver extends DeviceAdminReceiver {
    public static ComponentName component(Context ctx) {
        return new ComponentName(ctx, AdminReceiver.class);
    }
}
