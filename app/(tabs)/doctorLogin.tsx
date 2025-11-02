// DoctorLogin.tsx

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
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    useColorScheme,
} from "react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../lib/supabase"; // Ensure this path is correct
import { RootStackParamList } from "../../navigation/types";

// The navigation type for this screen
// NOTE: Ensure 'DoctorLogin' and 'doctorDashboard' are in your RootStackParamList
type DoctorLoginScreenProp = StackNavigationProp<RootStackParamList, "DoctorLogin">;

export default function DoctorLogin() {
    const navigation = useNavigation<DoctorLoginScreenProp>();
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
            // 1. Authenticate the user against Supabase auth
            const { error } = await supabase.auth.signInWithPassword({
                email,
                password,
            });

            if (error) {
                Alert.alert("Login Failed", error.message);
                return;
            }

            // --- Doctor-Specific Check (Optional but recommended) ---
            // If you want to ensure the user is actually a doctor before navigating,
            // you'd typically query the `doctors` table here, but for simple flow
            // continuation, we proceed to the dashboard. The dashboard should handle 
            // the full validation and redirect if the profile isn't found.
            
            // 2. On success, navigate to the doctor dashboard
            navigation.navigate("doctorDashboard");
            
        } catch (err: any) {
            Alert.alert("Unexpected Error", err.message || "Something went wrong during login.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <SafeAreaView style={{ flex: 1 }}>
            <LinearGradient
                colors={isDark ? ["#1c2a39", "#0a131c"] : ["#e0f2f1", "#b2dfdb"]}
                style={StyleSheet.absoluteFillObject}
            />
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : undefined}
                style={styles.container}
            >
                <Animated.View entering={FadeInUp.duration(1000).springify()} style={styles.header}>
                    {/* Updated Title */}
                    <Text style={[styles.title, isDark && styles.textLight]}>
                        Doctor Login
                    </Text>
                    <Text style={[styles.subtitle, isDark && styles.textMutedDark]}>
                        Welcome back, Doctor! Please sign in to your account.
                    </Text>
                </Animated.View>

                <Animated.View entering={FadeInDown.duration(1000).springify()} style={[styles.formCard, isDark && styles.formCardDark]}>
                    
                    {/* Email Input */}
                    <View style={styles.inputGroup}>
                        <Ionicons name="mail-outline" size={20} color={isDark ? "#888" : "#555"} style={styles.icon} />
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
                    
                    {/* Password Input */}
                    <View style={styles.inputGroup}>
                        <Ionicons name="lock-closed-outline" size={20} color={isDark ? "#888" : "#555"} style={styles.icon} />
                        <TextInput
                            placeholder="Password"
                            value={password}
                            onChangeText={setPassword}
                            style={[styles.input, isDark && styles.inputDark]}
                            secureTextEntry
                            placeholderTextColor={isDark ? "#888" : "#888"}
                        />
                    </View>
                    
                    {/* Login Button */}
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

                {/* Sign Up Link */}
                <TouchableOpacity onPress={() => navigation.navigate("doctorSignUp")} style={styles.ghostBtn}>
                    <Text style={[styles.ghostBtnText, isDark && styles.textMutedDark]}>
                        Not registered?{" "}
                        <Text style={{ fontWeight: "bold" }}>Sign Up</Text>
                    </Text>
                </TouchableOpacity>
                
                {/* Forgot Password (Placeholder) */}
                <TouchableOpacity onPress={() => Alert.alert("Coming Soon", "Password reset feature is under development.")} style={styles.ghostBtn}>
                    <Text style={[styles.ghostBtnText, isDark && styles.textMutedDark, { marginTop: 8 }]}>
                        Forgot Password?
                    </Text>
                </TouchableOpacity>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 24,
        justifyContent: "center",
        alignItems: "center",
    },
    header: {
        marginBottom: 30,
        alignItems: "center",
        alignSelf: "stretch",
    },
    title: {
        fontSize: 28,
        fontWeight: "800",
        color: "#4f1fc0ff", // Doctor-themed color for title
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
        backgroundColor: "rgba(19, 28, 45, 0.9)",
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
        color: "#ffffff", // Light text for dark mode
    },
    icon: {
        marginRight: 10,
    },
    button: {
        backgroundColor: "#4f1fc0ff", // Doctor-themed button color
        paddingVertical: 18,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        maxWidth: 400,
        marginTop: 10,
    },
    buttonDark: {
        backgroundColor: "#6c4cb6",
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