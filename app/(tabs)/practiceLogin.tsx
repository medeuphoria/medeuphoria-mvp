import React, { useState } from "react";
import {
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";

// 🏥 Dummy "database"
const dummyMedicalPractices = [
  { practiceId: "HOSP001", staffIds: ["STAFF100", "STAFF101", "STAFF102"] },
  { practiceId: "CLINIC123", staffIds: ["STAFF200", "STAFF201"] },
  { practiceId: "PRACTICE789", staffIds: ["STAFF300"] },
];

const MedicalPracticeLoginScreen = ({ navigation }: any) => {
  const [practiceId, setPracticeId] = useState("");
  const [staffId, setStaffId] = useState("");
  const [step, setStep] = useState<"enterPractice" | "enterStaff">("enterPractice");
  const [error, setError] = useState("");

  const fetchPracticeData = (id: string) => {
    return dummyMedicalPractices.find((p) => p.practiceId === id) || null;
  };

  const handleNext = () => {
    if (practiceId.trim().length === 0) return;
    const practiceData = fetchPracticeData(practiceId);
    if (practiceData) {
      setStep("enterStaff");
      setError("");
    } else {
      setError("❌ Medical Practice not found. Please check your ID.");
    }
  };

  const handleConfirm = () => {
    const practiceData = fetchPracticeData(practiceId);
    if (!practiceData) {
      setError("Medical Practice not found.");
      return;
    }

    if (practiceData.staffIds.includes(staffId.trim())) {
      // ✅ Navigate to practice dashboard
      setError("");
      navigation.navigate("MedicalPracticeDashboard", { practiceId, staffId });
    } else {
      setError("❌ Staff ID not recognized for this practice.");
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.container}
    >
      <View style={styles.card}>
        <Text style={styles.title}>
          {step === "enterPractice" ? "Medical Practice Login" : "Staff Verification"}
        </Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {step === "enterPractice" && (
          <>
            <Text style={styles.label}>Enter Medical Practice ID</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. HOSP001"
              value={practiceId}
              onChangeText={setPracticeId}
              autoCapitalize="characters"
              placeholderTextColor="#999"
            />

            <TouchableOpacity 
              style={[styles.button, practiceId ? styles.buttonActive : {}]} 
              onPress={handleNext}
              disabled={!practiceId}
            >
              <Text style={styles.buttonText}>Next</Text>
            </TouchableOpacity>
          </>
        )}

        {step === "enterStaff" && (
          <>
            <Text style={styles.label}>Enter Staff ID</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. STAFF100"
              value={staffId}
              onChangeText={setStaffId}
              autoCapitalize="characters"
              placeholderTextColor="#999"
            />

            <TouchableOpacity 
              style={[styles.button, styles.confirmButton]} 
              onPress={handleConfirm}
              disabled={!staffId}
            >
              <Text style={styles.buttonText}>Confirm & Continue</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.secondaryButton} 
              onPress={() => {
                setStep("enterPractice");
                setStaffId("");
                setError("");
              }}
            >
              <Text style={styles.secondaryButtonText}>Back</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8f9fa",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 24,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1d6fa1",
    marginBottom: 20,
    textAlign: "center",
  },
  label: {
    fontSize: 16,
    color: "#333",
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    marginBottom: 20,
    backgroundColor: "#f8f9fa",
  },
  button: {
    backgroundColor: "#1d6fa1",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  buttonActive: {
    backgroundColor: "#17a2b8",
  },
  confirmButton: {
    backgroundColor: "#28a745",
    marginBottom: 10,
  },
  buttonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 16,
  },
  secondaryButton: {
    alignItems: "center",
    padding: 10,
  },
  secondaryButtonText: {
    color: "#1d6fa1",
    fontSize: 14,
    fontWeight: "500",
  },
  error: {
    color: "red",
    textAlign: "center",
    marginBottom: 10,
  },
});

export default MedicalPracticeLoginScreen;
