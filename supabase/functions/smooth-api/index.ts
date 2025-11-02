// supabase/functions/smooth-api/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ============================================================================
// Agora RTC Token Builder - Correct Implementation
// ============================================================================
const VERSION = "007";

// Service type
const kServiceRtc = 1;

// RTC Privileges
const kPrivilegeJoinChannel = 1;
const kPrivilegePublishAudioStream = 2;
const kPrivilegePublishVideoStream = 3;
const kPrivilegePublishDataStream = 4;

function packUint16(buffer: number[], value: number) {
  buffer.push(value & 0xff);
  buffer.push((value >> 8) & 0xff);
}

function packUint32(buffer: number[], value: number) {
  buffer.push(value & 0xff);
  buffer.push((value >> 8) & 0xff);
  buffer.push((value >> 16) & 0xff);
  buffer.push((value >> 24) & 0xff);
}

function packString(buffer: number[], str: string) {
  const bytes = new TextEncoder().encode(str);
  packUint16(buffer, bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    buffer.push(bytes[i]);
  }
}

function packMapUint32(buffer: number[], map: Map<number, number>) {
  packUint16(buffer, map.size);
  for (const [key, value] of map) {
    packUint16(buffer, key);
    packUint32(buffer, value);
  }
}

async function hmacSign(key: string, message: Uint8Array): Promise<string> {
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(key),
    {
      name: "HMAC",
      hash: "SHA-256",
    },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign("HMAC", cryptoKey, message);
  const bytes = new Uint8Array(signature);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function buildToken(
  appId: string,
  appCertificate: string,
  channelName: string,
  uid: string,
  privilegeExpiredTs: number
): Promise<string> {
  const salt = Math.floor(Math.random() * 100000000);
  const ts = Math.floor(Date.now() / 1000);

  // Build message
  const messageBuffer: number[] = [];
  packUint32(messageBuffer, salt);
  packUint32(messageBuffer, ts);

  // Pack privileges
  const privileges = new Map<number, number>();
  privileges.set(kPrivilegeJoinChannel, privilegeExpiredTs);
  privileges.set(kPrivilegePublishAudioStream, privilegeExpiredTs);
  privileges.set(kPrivilegePublishVideoStream, privilegeExpiredTs);
  privileges.set(kPrivilegePublishDataStream, privilegeExpiredTs);

  packMapUint32(messageBuffer, privileges);

  const messageBytes = new Uint8Array(messageBuffer);
  let messageBinary = "";
  for (let i = 0; i < messageBytes.length; i++) {
    messageBinary += String.fromCharCode(messageBytes[i]);
  }
  const message = btoa(messageBinary);

  // Create signing content - DO NOT include channelName for standard RTC token
  const signingBuffer: number[] = [];
  packString(signingBuffer, appId);
  packString(signingBuffer, ""); // Empty channel name for standard RTC token
  packString(signingBuffer, uid);
  packString(signingBuffer, message);

  const signingBytes = new Uint8Array(signingBuffer);
  const signature = await hmacSign(appCertificate, signingBytes);

  // Build final token
  const contentBuffer: number[] = [];
  packString(contentBuffer, signature);
  packUint32(contentBuffer, salt);
  packUint32(contentBuffer, ts);
  packMapUint32(contentBuffer, privileges);

  const contentBytes = new Uint8Array(contentBuffer);
  let contentBinary = "";
  for (let i = 0; i < contentBytes.length; i++) {
    contentBinary += String.fromCharCode(contentBytes[i]);
  }
  const content = btoa(contentBinary);

  return VERSION + appId + content;
}

// ============================================================================
// Main Handler
// ============================================================================
serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, content-type, x-client-info, apikey",
      },
    });
  }

  try {
    console.log("📞 Agora token request received");

    // 1️⃣ Verify Authorization
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      console.error("❌ Missing Authorization header");
      return new Response(
        JSON.stringify({
          error: "Missing Authorization header",
        }),
        {
          status: 401,
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
          },
        }
      );
    }

    // 2️⃣ Parse Body
    const body = await req.json();
    const { appointmentId, userId } = body;

    console.log("📋 Request data:", {
      appointmentId,
      userId,
    });

    if (!appointmentId || !userId) {
      console.error("❌ Missing required fields");
      return new Response(
        JSON.stringify({
          error: "Missing appointmentId or userId",
        }),
        {
          status: 400,
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
          },
        }
      );
    }

    // 3️⃣ Initialize Supabase
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !supabaseServiceKey) {
      console.error("❌ Missing Supabase configuration");
      throw new Error("Missing Supabase configuration");
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // 4️⃣ Verify Authorization
    console.log("🔍 Verifying user authorization...");

    const { data: appt, error: apptError } = await supabase
      .from("appointments")
      .select("patient_id, doctor_id")
      .eq("id", appointmentId)
      .single();

    if (apptError || !appt) {
      console.error("❌ Appointment not found:", apptError);
      return new Response(
        JSON.stringify({
          error: "Appointment not found",
        }),
        {
          status: 404,
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
          },
        }
      );
    }

    const { data: doctor } = await supabase
      .from("doctors")
      .select("auth_id")
      .eq("id", appt.doctor_id)
      .single();

    const { data: patient } = await supabase
      .from("patients")
      .select("auth_id")
      .eq("id", appt.patient_id)
      .single();

    const isDoctor = doctor?.auth_id === userId;
    const isPatient = patient?.auth_id === userId;

    if (!isDoctor && !isPatient) {
      console.error("❌ User not authorized");
      return new Response(
        JSON.stringify({
          error: "User not authorized for this appointment",
        }),
        {
          status: 403,
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
          },
        }
      );
    }

    console.log("✅ User authorized as:", isDoctor ? "doctor" : "patient");

    // 5️⃣ Generate Token
    const appId = Deno.env.get("AGORA_APP_ID");
    const appCertificate = Deno.env.get("AGORA_APP_CERTIFICATE");

    if (!appId || !appCertificate) {
      console.error("❌ Missing Agora credentials");
      throw new Error("Missing AGORA configuration");
    }

    console.log("🔑 Using App ID:", appId);

    const channelName = `appt_${appointmentId}`;
    const expirationSeconds = 3600; // 1 hour
    const privilegeExpiredTs = Math.floor(Date.now() / 1000) + expirationSeconds;

    // Generate UID from userId
    const numericUid = Math.abs(
      Array.from(userId)
        .map((c) => c.charCodeAt(0))
        .reduce((acc, val) => (acc * 31 + val) % 2147483647, 7)
    );

    console.log("🎫 Generating token for:", {
      channelName,
      uid: numericUid,
      privilegeExpiredTs,
    });

    const token = await buildToken(
      appId,
      appCertificate,
      channelName,
      numericUid.toString(),
      privilegeExpiredTs
    );

    console.log("✅ Token generated successfully, length:", token.length);
    console.log("🎫 GENERATED TOKEN:", token);
    console.log("📊 Token Details - AppId:", appId, "ChannelName:", channelName, "UID:", numericUid);

    // 6️⃣ Return Response
    return new Response(
      JSON.stringify({
        token,
        channelName,
        uid: numericUid,
        appId,
        expiresAt: privilegeExpiredTs,
      }),
      {
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
        status: 200,
      }
    );
  } catch (err) {
    console.error("❌ Error:", err);
    return new Response(
      JSON.stringify({
        error: "Internal Server Error",
        details: err.message,
      }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  }
});
