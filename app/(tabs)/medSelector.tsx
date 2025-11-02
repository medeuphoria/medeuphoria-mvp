// MedicalPracticeSelector.tsx

import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import React from "react";
import {
    SafeAreaView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    useColorScheme,
} from "react-native";
import { RootStackParamList } from "../../navigation/types"; // Assuming this path

// The navigation type for this screen
// Note: Changed from "medSelector" to the convention "MedicalPracticeSelector" for clarity,
// but ensure it matches your RootStackParamList definition.
type SelectorScreenProp = StackNavigationProp<RootStackParamList, "medSelector">;

export default function MedicalPracticeSelector() {
    // The cast below should match your RootStackParamList definition
    const navigation = useNavigation<SelectorScreenProp>(); 
    const scheme = useColorScheme();
    const dark = scheme === "dark";

    // Function to handle navigation based on selection
    const handleRoleSelection = (role: string) => {
        if (role === "doctor") {
            // 👇 THE FIX: Navigate directly to Doctor Login (or DoctorAuthSelection if you prefer a choice screen)
            navigation.navigate("doctorLogin"); 
            
            /* * NOTE: I'm navigating to "DoctorAuthSelection" (the screen that offers 
             * LOGIN or SIGN UP) because that was the planned flow. If you want 
             * to go straight to login, change the line above to:
             * navigation.navigate("DoctorLogin");
            */

        } else if (role === "clinic_admin") {
            // Future route for Clinic/Hospital Admin Login
            alert("Clinic/Hospital Admin Login (Coming Soon)"); 
        } else if (role === "staff") {
            // Future route for front desk/nurses
            alert("Staff/Nurse Login (Coming Soon)");
        }
    };

    return (
        <SafeAreaView style={[styles.container, dark && styles.containerDark]}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={28} color={dark ? "#fff" : "#111"} />
                </TouchableOpacity>
                <Text style={[styles.title, dark && styles.textLight]}>
                    Select Your Role
                </Text>
            </View>

            <View style={styles.content}>
                <Text style={[styles.subtitle, dark && styles.textMutedDark]}>
                    How do you interact with MedEuphoria as part of a Medical Practice?
                </Text>

                {/* Doctor Card */}
                <TouchableOpacity
                    style={[styles.roleCard, dark && styles.cardDark]}
                    onPress={() => handleRoleSelection("doctor")}
                >
                    <Ionicons name="stethoscope-outline" size={40} color="#4f1fc0ff" />
                    <View style={styles.textGroup}>
                        <Text style={[styles.cardTitle, dark && styles.textLight]}>
                            Doctor / Specialist
                        </Text>
                        <Text style={[styles.cardDescription, dark && styles.textMutedDark]}>
                            Manage your schedule, appointments, and patient notes.
                        </Text>
                    </View>
                    <Ionicons name="chevron-forward-outline" size={24} color="#aaa" />
                </TouchableOpacity>

                {/* Clinic/Hospital Administrator Card (Future) */}
                <TouchableOpacity
                    style={[styles.roleCard, styles.disabledCard, dark && styles.cardDark]}
                    onPress={() => handleRoleSelection("clinic_admin")}
                    disabled={true}
                >
                    <Ionicons name="business-outline" size={40} color="#666" />
                    <View style={styles.textGroup}>
                        <Text style={[styles.cardTitle, styles.disabledText]}>
                            Clinic/Hospital Admin
                        </Text>
                        <Text style={[styles.cardDescription, styles.disabledText]}>
                            Manage practice resources and overall operations.
                        </Text>
                    </View>
                    <Ionicons name="lock-closed-outline" size={24} color="#666" />
                </TouchableOpacity>

                {/* Support Staff Card (Future) */}
                <TouchableOpacity
                    style={[styles.roleCard, styles.disabledCard, dark && styles.cardDark]}
                    onPress={() => handleRoleSelection("staff")}
                    disabled={true}
                >
                    <Ionicons name="people-outline" size={40} color="#666" />
                    <View style={styles.textGroup}>
                        <Text style={[styles.cardTitle, styles.disabledText]}>
                            Support Staff / Nurse
                        </Text>
                        <Text style={[styles.cardDescription, styles.disabledText]}>
                            Handle patient check-in and basic charting.
                        </Text>
                    </View>
                    <Ionicons name="lock-closed-outline" size={24} color="#666" />
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#f6f9fb",
    },
    containerDark: {
        backgroundColor: "#0b1220",
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 15,
        paddingTop: 10,
        paddingBottom: 20,
    },
    backButton: {
        marginRight: 15,
    },
    title: {
        fontSize: 22,
        fontWeight: "bold",
        color: "#111",
    },
    content: {
        flex: 1,
        paddingHorizontal: 20,
    },
    subtitle: {
        fontSize: 16,
        color: "#666",
        textAlign: "center",
        marginBottom: 30,
    },
    roleCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: "#fff",
        borderRadius: 15,
        padding: 20,
        marginBottom: 15,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 5,
        elevation: 5,
    },
    cardDark: {
        backgroundColor: "#131c2d",
    },
    textGroup: {
        flex: 1,
        marginLeft: 15,
        marginRight: 10,
    },
    cardTitle: {
        fontSize: 18,
        fontWeight: "bold",
        color: "#111",
    },
    cardDescription: {
        fontSize: 13,
        color: "#666",
        marginTop: 5,
    },
    disabledCard: {
        opacity: 0.5,
    },
    disabledText: {
        color: "#666",
    },
    textLight: {
        color: "#fff",
    },
    textMutedDark: {
        color: "#aaa",
    },
});