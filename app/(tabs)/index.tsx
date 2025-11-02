// WelcomeScreen.tsx (The Index Screen)

import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import {
  Image,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
} from "react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import Logo from "../../assets/images/Logo.jpg";
// Ensure you have updated the RootStackParamList in '../../navigation/types' 
// to include 'MedicalPracticeSelector', 'patientLogin', 'patientSignUp', etc.
import { RootStackParamList } from "../../navigation/types";

// The navigation type for this screen
type WelcomeScreenProp = StackNavigationProp<RootStackParamList, "Welcome">;

export default function WelcomeScreen() {
  const navigation = useNavigation<WelcomeScreenProp>();
  const scheme = useColorScheme();
  const dark = scheme === "dark";

  const navigateToLogin = (userType: string) => {
    // Navigate to the appropriate login screen based on user type
    if (userType === "patient") {
      // Assuming 'patientLogin' is the route name for the patient login screen
      navigation.navigate("patientLogin");
    } else if (userType === "medical_practice") {
      // **NEW LOGIC:** Navigate to the intermediate selector screen
      navigation.navigate("medSelector");
    }
    // Add other navigation cases as needed
    else {
      // Fallback for other roles not fully implemented yet
      alert(`Login flow for ${userType} is not yet fully configured.`);
    }
  };

  const navigateToSignUp = (userType: string) => {
    // Navigate to signup screens
    if (userType === "patient") {
      navigation.navigate("PatientSignUp");
    }
    // Add other signup flows as needed
  };

  return (
    <SafeAreaView style={[styles.container, dark ? styles.containerDark : {}]}>
      <LinearGradient
        colors={dark ? ["#1c2a39", "#0a131c"] : ["#e0f2f1", "#b2dfdb"]}
        style={StyleSheet.absoluteFillObject}
      />
      <View style={styles.content}>
        <Animated.View entering={FadeInUp.duration(1000).springify()} style={styles.header}>
          <Image
            source={Logo}
            style={styles.logo}
          />
        </Animated.View>

        <Animated.View entering={FadeInDown.duration(1000).springify()} style={styles.welcomeSection}>
          <Text style={[styles.welcomeTitle, dark ? styles.textLight : {}]}>
            Welcome
          </Text>
          <Text style={[styles.welcomeSubtitle, dark ? styles.textMutedDark : {}]}>
            I am your healthcare companion. Please tell me who you are so I can help.
          </Text>
        </Animated.View>

        <View style={styles.cardGrid}>
          {/* Patient Card */}
          <TouchableOpacity
            style={[styles.userCard, dark ? styles.cardDark : {}]}
            onPress={() => navigateToLogin("patient")}
          >
            <Ionicons name="person-outline" size={36} color="#1d6fa1" />
            <Text style={[styles.cardText, dark ? styles.textLight : {}]}>
              Patient
            </Text>
            <Text style={[styles.cardSubtext, dark ? styles.textMutedDark : {}]}>
              Access your health records
            </Text>
          </TouchableOpacity>

          {/* Medical Practice Card (Doctor Flow Entry Point) */}
          <TouchableOpacity
            style={[styles.userCard, dark ? styles.cardDark : {}]}
            onPress={() => navigateToLogin("medical_practice")} // <-- UPDATED to new selector screen
          >
            <Ionicons name="medical-outline" size={36} color="#28a745" />
            <Text style={[styles.cardText, dark ? styles.textLight : {}]}>
              Medical Practice
            </Text>
            <Text style={[styles.cardSubtext, dark ? styles.textMutedDark : {}]}>
              Manage patients
            </Text>
          </TouchableOpacity>

          {/* Insurance Card */}
          <TouchableOpacity
            style={[styles.userCard, dark ? styles.cardDark : {}]}
            onPress={() => navigateToLogin("insurance")}
          >
            <Ionicons name="shield-checkmark-outline" size={36} color="#ff9800" />
            <Text style={[styles.cardText, dark ? styles.textLight : {}]}>
              Insurance
            </Text>
            <Text style={[styles.cardSubtext, dark ? styles.textMutedDark : {}]}>
              View coverage
            </Text>
          </TouchableOpacity>

          {/* Pharmacy Card */}
          <TouchableOpacity
            style={[styles.userCard, dark ? styles.cardDark : {}]}
            onPress={() => navigateToLogin("pharmacy")}
          >
            <Ionicons name="medkit-outline" size={36} color="#e91e63" />
            <Text style={[styles.cardText, dark ? styles.textLight : {}]}>
              Pharmacy
            </Text>
            <Text style={[styles.cardSubtext, dark ? styles.textMutedDark : {}]}>
              Prescription management
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.quickActions}>
          <Text style={[styles.quickActionsTitle, dark ? styles.textLight : {}]}>
            New to MedEuphoria?
          </Text>
          <TouchableOpacity
            style={[styles.signUpButton, dark ? styles.signUpButtonDark : {}]}
            onPress={() => navigateToSignUp("patient")}
          >
            <Text style={styles.signUpButtonText}>Sign Up</Text>
          </TouchableOpacity>
        </View>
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
  content: {
    flex: 1,
    paddingTop: 40,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "space-around", 
  },
  header: {
    alignItems: "center",
  },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 100,
  },
  brandText: {
    fontSize: 24,
    fontWeight: "800",
    color: "#1d6fa1",
    marginTop: 10,
  },
  welcomeSection: {
    alignItems: "center",
    paddingHorizontal: 20,
  },
  welcomeTitle: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#1d6fa1",
  },
  welcomeSubtitle: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    marginTop: 10,
    lineHeight: 24,
  },
  cardGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    width: "100%",
  },
  userCard: {
    width: "48%",
    backgroundColor: "#fff",
    borderRadius: 15,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 15,
    minHeight: 160,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 8,
  },
  cardDark: {
    backgroundColor: "#131c2d",
  },
  cardText: {
    fontSize: 16,
    fontWeight: "bold",
    textAlign: "center",
    marginTop: 15,
    color: "#333",
  },
  cardSubtext: {
    fontSize: 12,
    textAlign: "center",
    marginTop: 5,
    color: "#666",
  },
  quickActions: {
    alignItems: "center",
    width: "100%",
  },
  quickActionsTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#333",
    marginBottom: 15,
  },
  signUpButton: {
    backgroundColor: "#1d6fa1",
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 25,
  },
  signUpButtonDark: {
    backgroundColor: "#2980b9",
  },
  signUpButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  textLight: {
    color: "#fff",
  },
  textMutedDark: {
    color: "#aaa",
  },
});