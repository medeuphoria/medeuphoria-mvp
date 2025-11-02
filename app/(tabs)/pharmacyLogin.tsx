import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useColorScheme,
} from "react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../lib/supabase";
import { RootStackParamList } from "../navigation/types";

type PharmacyLoginScreenProp = StackNavigationProp<RootStackParamList, "PharmacyLogin">;

export default function PharmacyLoginScreen() {
  const navigation = useNavigation<PharmacyLoginScreenProp>();
  const scheme = useColorScheme();
  const isDark = scheme === "dark";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!email || !password) {
      Alert.alert("Missing Information", "Please enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      // Step 1: Authenticate the user
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) {
        throw new Error(authError.message);
      }
      
      if (!user) {
        throw new Error("User not found after authentication.");
      }

      console.log("User authenticated successfully:", user.id);

      // Step 2: Query the profiles table to check the user's role
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, email")
        .eq("id", user.id)
        .single();
      
      if (profileError) {
        console.error("Profile query error:", profileError);
        
        // If profile doesn't exist, the user might not have completed signup
        if (profileError.code === 'PGRST116') { // No rows returned
          throw new Error("User profile not found. Please complete your signup process.");
        } else {
          throw new Error("Could not fetch user profile: " + profileError.message);
        }
      }

      if (!profile) {
        throw new Error("User profile not found.");
      }

      console.log("User profile found:", profile);

      // Step 3: Check if the user has the 'pharmacy' role
      if (profile.role === "pharmacy") {
        Alert.alert(
          "Success", 
          "Welcome to Pharmacy Dashboard!",
          [
            {
              text: "OK",
              onPress: () => {
                // TODO: Navigate to pharmacy dashboard when it exists
                // navigation.navigate("PharmacyDashboard");
                console.log("Would navigate to PharmacyDashboard");
              }
            }
          ]
        );
      } else if (profile.role === "patient") {
        Alert.alert(
          "Wrong Account Type", 
          "You have a patient account. Please use the patient login.",
          [
            {
              text: "Go to Patient Login",
              onPress: () => navigation.navigate("PatientLogin")
            },
            {
              text: "Cancel",
              style: "cancel"
            }
          ]
        );
        await supabase.auth.signOut();
      } else {
        // Sign out unauthorized users for security
        await supabase.auth.signOut();
        Alert.alert(
          "Access Denied", 
          `You have a ${profile.role} account. This login is for pharmacy staff only.`
        );
      }
    } catch (err: any) {
      console.error("Login error:", err);
      Alert.alert("Login Failed", err.message || "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  }

  const handleGoBack = () => {
    navigation.navigate("Welcome");
  };

  const handleForgotPassword = async () => {
    if (!email) {
      Alert.alert("Enter Email", "Please enter your email address first.");
      return;
    }

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email);
      if (error) {
        Alert.alert("Error", error.message);
      } else {
        Alert.alert("Success", "Password reset email sent!");
      }
    } catch (err: any) {
      Alert.alert("Error", "Failed to send reset email.");
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <LinearGradient
        colors={isDark ? ["#1c2a39", "#0a131c"] : ["#e0f2f1", "#b2dfdb"]}
        style={StyleSheet.absoluteFillObject}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.container}>
          <Animated.View entering={FadeInUp.duration(1000).springify()} style={styles.header}>
            <TouchableOpacity onPress={handleGoBack} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color={isDark ? "#fff" : "#2c3e50"} />
            </TouchableOpacity>
            <Text style={[styles.title, isDark && styles.textLight]}>
              Pharmacy Login
            </Text>
            <Text style={[styles.subtitle, isDark && styles.textMutedDark]}>
              Sign in to manage prescriptions and pharmacy operations.
            </Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.duration(1000).springify()} style={[styles.formCard, isDark && styles.formCardDark]}>
            <View style={styles.inputGroup}>
              <Ionicons name="mail-outline" size={20} color={isDark ? "#888" : "#555"} />
              <TextInput
                placeholder="Email Address"
                value={email}
                onChangeText={setEmail}
                style={[styles.input, isDark && styles.inputDark]}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholderTextColor={isDark ? "#888" : "#888"}
              />
            </View>
            
            <View style={styles.inputGroup}>
              <Ionicons name="lock-closed-outline" size={20} color={isDark ? "#888" : "#555"} />
              <TextInput
                placeholder="Password"
                value={password}
                onChangeText={setPassword}
                style={[styles.input, isDark && styles.inputDark]}
                secureTextEntry
                placeholderTextColor={isDark ? "#888" : "#888"}
              />
            </View>

            <TouchableOpacity onPress={handleForgotPassword} style={styles.forgotPassword}>
              <Text style={[styles.forgotPasswordText, isDark && styles.textMutedDark]}>
                Forgot Password?
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.button, isDark && styles.buttonDark, loading && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Log In</Text>
              )}
            </TouchableOpacity>
          </Animated.View>

          <TouchableOpacity onPress={handleGoBack} style={styles.ghostBtn}>
            <Text style={[styles.ghostBtnText, isDark && styles.textMutedDark]}>
              Go back to welcome screen
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 24,
    justifyContent: "center",
    alignItems: "center",
    flexGrow: 1,
  },
  header: {
    marginBottom: 30,
    alignItems: "center",
    alignSelf: "stretch",
    position: "relative",
  },
  backButton: {
    position: "absolute",
    left: 0,
    top: 0,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#2c3e50",
    textAlign: "center",
  },
  subtitle: {
    fontSize: 16,
    color: "#7f8c8d",
    marginTop: 8,
    textAlign: "center",
  },
  formCard: {
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    borderRadius: 20,
    padding: 24,
    width: "100%",
    maxWidth: 400,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  formCardDark: {
    backgroundColor: "rgba(28, 42, 57, 0.9)",
  },
  inputGroup: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ecf0f1",
    borderRadius: 12,
    marginBottom: 16,
    paddingHorizontal: 15,
  },
  input: {
    flex: 1,
    paddingVertical: 15,
    fontSize: 16,
    color: "#34495e",
  },
  inputDark: {
    backgroundColor: "transparent",
    color: "#ecf0f1",
  },
  forgotPassword: {
    alignSelf: "flex-end",
    marginBottom: 16,
  },
  forgotPasswordText: {
    color: "#7f8c8d",
    fontSize: 14,
  },
  button: {
    backgroundColor: "#e91e63",
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    maxWidth: 400,
    marginTop: 10,
  },
  buttonDark: {
    backgroundColor: "#c2185b",
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
  },
  ghostBtn: {
    marginTop: 16,
    alignItems: "center",
  },
  ghostBtnText: {
    color: "#7f8c8d",
    fontSize: 14,
  },
  textLight: {
    color: "#fff",
  },
  textMutedDark: {
    color: "#aaa",
  },
});