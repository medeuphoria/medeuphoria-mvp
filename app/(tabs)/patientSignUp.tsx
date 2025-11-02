import { Ionicons } from "@expo/vector-icons";
// Removed: import { Picker } from "@react-native-picker/picker";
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

type PatientSignUpScreenProp = StackNavigationProp<RootStackParamList, "PatientSignUp">;

export default function PatientSignUpScreen() {
  const navigation = useNavigation<PatientSignUpScreenProp>();
  const scheme = useColorScheme();
  const isDark = scheme === "dark";

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [gender, setGender] = useState("male");
  const [loading, setLoading] = useState(false);
  const [isGenderOpen, setIsGenderOpen] = useState(false); // New state for dropdown

  async function handleSignUp() {
    if (!firstName || !lastName || !email || !password) {
      Alert.alert("Error", "All fields are required.");
      return;
    }

    setLoading(true);

    try {
      const { error: authError } = await supabase.auth.signUp({
        email: email,
        password: password,
        options: {
          data: {
            role: 'patient',
            first_name: firstName,
            last_name: lastName,
            gender: gender,
          },
        },
      });

      if (authError) {
        Alert.alert("Sign Up Error", authError.message);
        return;
      }

      Alert.alert(
        "Registration Successful",
        "Your account has been created. You can now log in.",
        [
          {
            text: "OK",
            onPress: () => navigation.navigate("patientLogin")
          }
        ]
      );
    } catch (err: any) {
      console.error('Patient signup error:', err);
      Alert.alert("Error", err.message || "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  }

  const handleGoToLogin = () => {
    navigation.navigate("patientLogin");
  };

  const GenderOptions = [
    { label: "Male", value: "male" },
    { label: "Female", value: "female" },
    { label: "Other", value: "other" },
  ];

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <LinearGradient
        colors={isDark ? ["#1c2a39", "#0a131c"] : ["#e0f2f1", "#b2dfdb"]}
        style={StyleSheet.absoluteFillObject}
      />
      <ScrollView contentContainerStyle={styles.container}>
        <Animated.View entering={FadeInUp.duration(1000).springify()} style={styles.header}>
          <Text style={[styles.title, isDark && styles.textLight]}>
            Create Patient Account
          </Text>
          <Text style={[styles.subtitle, isDark && styles.textMutedDark]}>
            Sign up to access your health dashboard.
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
          
          {/* 👇 REPLACED THE PICKER WITH A CUSTOM DROPDOWN VIEW */}
          <TouchableOpacity 
            style={[styles.inputGroup, styles.dropdownInput]} 
            onPress={() => setIsGenderOpen(!isGenderOpen)}
            activeOpacity={0.7}
          >
            <Ionicons name="transgender-outline" size={20} color={isDark ? "#888" : "#555"} />
            <Text style={[styles.dropdownText, isDark && styles.inputDark]}>
              {gender.charAt(0).toUpperCase() + gender.slice(1)}
            </Text>
            <Ionicons name={isGenderOpen ? "chevron-up" : "chevron-down"} size={20} color={isDark ? "#888" : "#555"} />
          </TouchableOpacity>

          {isGenderOpen && (
            <View style={[styles.dropdownOptions, isDark && styles.dropdownOptionsDark]}>
              {GenderOptions.map((option) => (
                <TouchableOpacity
                  key={option.value}
                  style={styles.optionItem}
                  onPress={() => {
                    setGender(option.value);
                    setIsGenderOpen(false);
                  }}
                >
                  <Text style={[
                    styles.optionText, 
                    isDark && styles.textLight, 
                    gender === option.value && styles.optionSelectedText
                  ]}>
                    {option.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          {/* 👆 END CUSTOM DROPDOWN */}
          
        </Animated.View>

        <TouchableOpacity
          style={[styles.button, isDark && styles.buttonDark]}
          onPress={handleSignUp}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Sign Up</Text>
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
    minHeight: '100%', // Ensure content takes up full height for centering
  },
  header: {
    marginBottom: 30,
    alignItems: "center",
    alignSelf: "stretch",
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
    color: "#168ba8ff",
  },
  // New Dropdown Styles
  dropdownInput: {
    paddingVertical: 15,
    justifyContent: 'space-between',
    backgroundColor: "#ecf0f1",
  },
  dropdownText: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    color: "#34495e",
  },
  dropdownOptions: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginTop: -8, // Pull up closer to the input
    marginBottom: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#bdc3c7',
    zIndex: 10, // Ensure it sits above other elements if possible
    position: 'relative', // ScrollView handles positioning
  },
  dropdownOptionsDark: {
    backgroundColor: '#1c2a39',
    borderColor: '#7f8c8d',
  },
  optionItem: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  optionText: {
    fontSize: 16,
    color: "#34495e",
  },
  optionSelectedText: {
    fontWeight: '700',
    color: '#3498db', // Highlight selected option
  },
  // End New Dropdown Styles
  button: {
    backgroundColor: "#3498db",
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: "center",
    width: "100%",
    maxWidth: 400,
    marginTop: 20,
  },
  buttonDark: {
    backgroundColor: "#2980b9",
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