// DoctorSignUp.tsx

import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    useColorScheme,
    View,
} from "react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../lib/supabase";
import { RootStackParamList } from "../navigation/types";

type DoctorSignUpScreenProp = StackNavigationProp<RootStackParamList, "doctorSignUp">;

export default function DoctorSignUpScreen() {
    const navigation = useNavigation<DoctorSignUpScreenProp>();
    const scheme = useColorScheme();
    const isDark = scheme === "dark";

    const [firstName, setFirstName] = useState("");
    const [lastName, setLastName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [licenseNumber, setLicenseNumber] = useState("");
    const [specialty, setSpecialty] = useState("");
    
    const [loading, setLoading] = useState(false);

    async function handleSignUp() {
        if (!firstName || !lastName || !email || !password || !licenseNumber || !specialty) {
            Alert.alert("Error", "All fields, including license number and specialty, are required.");
            return;
        }

        setLoading(true);

        try {
            const { 
                data: { user }, 
                error: authError 
            } = await supabase.auth.signUp({
                email: email,
                password: password,
                options: {
                    data: {
                        role: 'doctor',
                        first_name: firstName,
                        last_name: lastName,
                        specialty: specialty,
                        license_number: licenseNumber,
                    },
                },
            });

            if (authError) {
                Alert.alert("Sign Up Error", authError.message);
                return;
            }

            if (user) {
                Alert.alert(
                    "Registration Successful",
                    "Your account has been created! Please log in while your credentials are verified.",
                    [
                        {
                            text: "OK",
                            onPress: () => navigation.navigate("doctorLogin")
                        }
                    ]
                );
            }
        } catch (err: any) {
            console.error('Doctor signup error:', err);
            Alert.alert("Unexpected Error", err.message || "An unexpected error occurred during sign up.");
        } finally {
            setLoading(false);
        }
    }

    const handleGoToLogin = () => {
        navigation.navigate("doctorLogin");
    };

    return (
        <SafeAreaView style={{ flex: 1 }}>
            <LinearGradient
                colors={isDark ? ["#1c2a39", "#0a131c"] : ["#e0f2f1", "#b2dfdb"]}
                style={StyleSheet.absoluteFillObject}
            />
            <ScrollView contentContainerStyle={styles.container}>
                <Animated.View entering={FadeInUp.duration(1000).springify()} style={styles.header}>
                    <Text style={[styles.title, isDark && styles.textLight]}>
                        Create Doctor Account
                    </Text>
                    <Text style={[styles.subtitle, isDark && styles.textMutedDark]}>
                        Register your professional profile and credentials.
                    </Text>
                </Animated.View>

                <Animated.View entering={FadeInDown.duration(1000).springify()} style={[styles.formCard, isDark && styles.formCardDark]}>
                    
                    <View style={styles.inputGroup}>
                        <Ionicons name="person-outline" size={20} color={isDark ? "#888" : "#555"} />
                        <TextInput
                            style={[styles.input, isDark && styles.inputDark]}
                            placeholder="First Name"
                            placeholderTextColor={isDark ? "#888" : "#888"}
                            value={firstName}
                            onChangeText={setFirstName}
                            autoCapitalize="words"
                        />
                    </View>

                    <View style={styles.inputGroup}>
                        <Ionicons name="person-outline" size={20} color={isDark ? "#888" : "#555"} />
                        <TextInput
                            style={[styles.input, isDark && styles.inputDark]}
                            placeholder="Last Name"
                            placeholderTextColor={isDark ? "#888" : "#888"}
                            value={lastName}
                            onChangeText={setLastName}
                            autoCapitalize="words"
                        />
                    </View>

                    <View style={styles.inputGroup}>
                        <Ionicons name="mail-outline" size={20} color={isDark ? "#888" : "#555"} />
                        <TextInput
                            style={[styles.input, isDark && styles.inputDark]}
                            placeholder="Email Address"
                            placeholderTextColor={isDark ? "#888" : "#888"}
                            value={email}
                            onChangeText={setEmail}
                            keyboardType="email-address"
                            autoCapitalize="none"
                        />
                    </View>

                    <View style={styles.inputGroup}>
                        <Ionicons name="lock-closed-outline" size={20} color={isDark ? "#888" : "#555"} />
                        <TextInput
                            style={[styles.input, isDark && styles.inputDark]}
                            placeholder="Password"
                            placeholderTextColor={isDark ? "#888" : "#888"}
                            value={password}
                            onChangeText={setPassword}
                            secureTextEntry
                        />
                    </View>
                    
                    <View style={styles.inputGroup}>
                        <Ionicons name="medkit-outline" size={20} color={isDark ? "#888" : "#555"} />
                        <TextInput
                            style={[styles.input, isDark && styles.inputDark]}
                            placeholder="Primary Specialty (e.g., Cardiology)"
                            placeholderTextColor={isDark ? "#888" : "#888"}
                            value={specialty}
                            onChangeText={setSpecialty}
                            autoCapitalize="words"
                        />
                    </View>
                    
                    <View style={styles.inputGroup}>
                        <Ionicons name="finger-print-outline" size={20} color={isDark ? "#888" : "#555"} />
                        <TextInput
                            style={[styles.input, isDark && styles.inputDark]}
                            placeholder="Official Medical License Number"
                            placeholderTextColor={isDark ? "#888" : "#888"}
                            value={licenseNumber}
                            onChangeText={setLicenseNumber}
                            autoCapitalize="none"
                        />
                    </View>
                </Animated.View>

                <TouchableOpacity
                    style={[styles.button, isDark && styles.buttonDark]}
                    onPress={handleSignUp}
                    disabled={loading}
                >
                    {loading ? (
                        <ActivityIndicator color="#fff" />
                    ) : (
                        <Text style={styles.buttonText}>Register Account</Text>
                    )}
                </TouchableOpacity>
                
                <TouchableOpacity style={styles.ghostBtn} onPress={handleGoToLogin}>
                    <Text style={[styles.ghostBtnText, isDark && styles.textMutedDark]}>
                        Already have an account? Log in
                    </Text>
                </TouchableOpacity>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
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
        color: "#4f1fc0",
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
        color: "#fff",
    },
    button: {
        backgroundColor: "#4f1fc0",
        paddingVertical: 18,
        borderRadius: 12,
        alignItems: "center",
        width: "100%",
        maxWidth: 400,
        marginTop: 20,
    },
    buttonDark: {
        backgroundColor: "#6c4cb6",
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