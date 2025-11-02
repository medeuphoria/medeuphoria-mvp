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

// 🛡️ Dummy "database"
const dummyInsuranceCompanies = [
  { insuranceId: "INS001", staffIds: ["AGENT100", "AGENT101"] },
  { insuranceId: "INSUREX23", staffIds: ["AGENT200", "AGENT201", "AGENT202"] },
  { insuranceId: "COVERME45", staffIds: ["AGENT300"] },
];

const InsuranceLoginScreen = ({ navigation }: any) => {
  const [insuranceId, setInsuranceId] = useState("");
  const [staffId, setStaffId] = useState("");
  const [step, setStep] = useState<"enterInsurance" | "enterStaff">("enterInsurance");
  const [error, setError] = useState("");

  const fetchInsuranceData = (id: string) => {
    return dummyInsuranceCompanies.find((c) => c.insuranceId === id) || null;
  };

  const handleNext = () => {
    if (insuranceId.trim().length === 0) return;
    const insuranceData = fetchInsuranceData(insuranceId);
    if (insuranceData) {
      setStep("enterStaff");
      setError("");
    } else {
      setError("❌ Insurance company not found. Please check your ID.");
    }
  };

  const handleConfirm = () => {
    const insuranceData = fetchInsuranceData(insuranceId);
    if (!insuranceData) {
      setError("Insurance company not found.");
      return;
    }

    if (insuranceData.staffIds.includes(staffId.trim())) {
      // ✅ Navigate to insurance dashboard
      setError("");
      navigation.navigate("InsuranceDashboard", { insuranceId, staffId });
    } else {
      setError("❌ Staff/Agent ID not recognized for this company.");
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.container}
    >
      <View style={styles.card}>
        <Text style={styles.title}>
          {step === "enterInsurance" ? "Insurance Login" : "Staff Verification"}
        </Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {step === "enterInsurance" && (
          <>
            <Text style={styles.label}>Enter Insurance Company ID</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. INS001"
              value={insuranceId}
              onChangeText={setInsuranceId}
              autoCapitalize="characters"
              placeholderTextColor="#999"
            />

            <TouchableOpacity 
              style={[styles.button, insuranceId ? styles.buttonActive : {}]} 
              onPress={handleNext}
              disabled={!insuranceId}
            >
              <Text style={styles.buttonText}>Next</Text>
            </TouchableOpacity>
          </>
        )}

        {step === "enterStaff" && (
          <>
            <Text style={styles.label}>Enter Staff / Agent ID</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. AGENT100"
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
                setStep("enterInsurance");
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

export default InsuranceLoginScreen;
