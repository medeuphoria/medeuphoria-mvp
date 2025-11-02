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

// 🗂️ Dummy "databases"
const dummyData = {
  patient: [
    { patientId: "PAT12345", birthId: "BIRTH1980" },
    { patientId: "PAT67890", birthId: "BIRTH1995" },
  ],
  medicalPractice: [
    { practiceId: "HOSP001", staffIds: ["STAFF100", "STAFF101"] },
    { practiceId: "CLINIC123", staffIds: ["STAFF200"] },
  ],
  insurance: [
    { insuranceId: "INS001", staffIds: ["AGENT100", "AGENT101"] },
    { insuranceId: "INSUREX23", staffIds: ["AGENT200"] },
  ],
  pharmacy: [
    { pharmacyId: "PHARM001", staffIds: ["PHARM100", "PHARM101"] },
    { pharmacyId: "PHARMX45", staffIds: ["PHARM200"] },
  ],
};

type Props = {
  route: { params: { entityType: "patient" | "medicalPractice" | "insurance" | "pharmacy" } };
  navigation: any;
};

const UniversalLoginScreen = ({ route, navigation }: Props) => {
  const { entityType } = route.params;
  const [id1, setId1] = useState("");
  const [id2, setId2] = useState("");
  const [step, setStep] = useState<"first" | "second">("first");
  const [error, setError] = useState("");

  // Entity-specific labels & routing
  const config = {
    patient: {
      title1: "Patient Login",
      label1: "Enter Patient ID",
      title2: "Confirm Identity",
      label2: "Enter Birth ID",
      dashboard: "PatientDashboard",
      fetchData: (id: string) => dummyData.patient.find((p) => p.patientId === id),
      check: (record: any, val: string) => record.birthId === val,
    },
    medicalPractice: {
      title1: "Medical Practice Login",
      label1: "Enter Medical Practice ID",
      title2: "Staff Verification",
      label2: "Enter Staff ID",
      dashboard: "MedicalPracticeDashboard",
      fetchData: (id: string) => dummyData.medicalPractice.find((p) => p.practiceId === id),
      check: (record: any, val: string) => record.staffIds.includes(val),
    },
    insurance: {
      title1: "Insurance Login",
      label1: "Enter Insurance Company ID",
      title2: "Staff Verification",
      label2: "Enter Staff/Agent ID",
      dashboard: "InsuranceDashboard",
      fetchData: (id: string) => dummyData.insurance.find((c) => c.insuranceId === id),
      check: (record: any, val: string) => record.staffIds.includes(val),
    },
    pharmacy: {
      title1: "Pharmacy Login",
      label1: "Enter Pharmacy ID",
      title2: "Staff Verification",
      label2: "Enter Staff ID",
      dashboard: "PharmacyDashboard",
      fetchData: (id: string) => dummyData.pharmacy.find((p) => p.pharmacyId === id),
      check: (record: any, val: string) => record.staffIds.includes(val),
    },
  };

  const entity = config[entityType];

  const handleNext = () => {
    if (id1.trim().length === 0) return;
    const record = entity.fetchData(id1.trim());
    if (record) {
      setStep("second");
      setError("");
    } else {
      setError(`❌ ${entityType} not found. Please check your ID.`);
    }
  };

  const handleConfirm = () => {
    const record = entity.fetchData(id1.trim());
    if (!record) {
      setError(`${entityType} not found.`);
      return;
    }

    if (entity.check(record, id2.trim())) {
      // ✅ Success: navigate to correct dashboard
      setError("");
      navigation.navigate(entity.dashboard, { id1, id2 });
    } else {
      setError("❌ Second ID does not match. Please try again.");
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.container}
    >
      <View style={styles.card}>
        <Text style={styles.title}>
          {step === "first" ? entity.title1 : entity.title2}
        </Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {step === "first" && (
          <>
            <Text style={styles.label}>{entity.label1}</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter ID"
              value={id1}
              onChangeText={setId1}
              autoCapitalize="characters"
              placeholderTextColor="#999"
            />

            <TouchableOpacity 
              style={[styles.button, id1 ? styles.buttonActive : {}]} 
              onPress={handleNext}
              disabled={!id1}
            >
              <Text style={styles.buttonText}>Next</Text>
            </TouchableOpacity>
          </>
        )}

        {step === "second" && (
          <>
            <Text style={styles.label}>{entity.label2}</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter ID"
              value={id2}
              onChangeText={setId2}
              autoCapitalize="characters"
              placeholderTextColor="#999"
            />

            <TouchableOpacity 
              style={[styles.button, styles.confirmButton]} 
              onPress={handleConfirm}
              disabled={!id2}
            >
              <Text style={styles.buttonText}>Confirm & Continue</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.secondaryButton} 
              onPress={() => {
                setStep("first");
                setId2("");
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

export default UniversalLoginScreen;
