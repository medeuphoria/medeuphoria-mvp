import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

export default function ProfileScreen() {
  const [editVisible, setEditVisible] = useState(false);


  const [profile, setProfile] = useState({
    patientId: "PAT12345",
    name: "Mpumelelo Dlamini",
    email: "mpume@email.com",
  });

  const [medicalAid] = useState({
    name: "Discovery Health",
    option: "Classic Saver",
    memberNumber: "DISC-987654321",
  });
  
  const [email, setEmail] = useState(profile.email);
  const [editMedicalVisible, setEditMedicalVisible] = useState(false);
  const [scheme, setScheme] = useState(medicalAid.name);
  const [option, setOption] = useState(medicalAid.option);
  const [memberNumber, setMemberNumber] = useState(medicalAid.memberNumber);

  // Save changes
  const handleSave = () => {
    setProfile((prev) => ({ ...prev, email }));
    setEditVisible(false);
  };

  return (
    <ScrollView style={styles.container}>
      {/* Profile Header */}
      <View style={styles.headerCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>MD</Text>
        </View>
        <Text style={styles.name}>{profile.name}</Text>
        <Text style={styles.subText}>Patient ID: {profile.patientId}</Text>

        <View style={styles.headerBtns}>
          <TouchableOpacity style={styles.btnOutline}>
            <Text style={styles.btnOutlineText}>My Accounts</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.btnFilled}
            onPress={() => setEditVisible(true)}
          >
            <Text style={styles.btnFilledText}>Edit Profile</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Medical Aid Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Medical Aid</Text>
          <TouchableOpacity onPress={() => setEditMedicalVisible(true)}>
            <Ionicons name="pencil" size={18} color="#1d6fa1" />
          </TouchableOpacity>
        </View>
        <Text style={styles.label}>Scheme</Text>
        <Text style={styles.value}>{medicalAid.name}</Text>

        <Text style={styles.label}>Option</Text>
        <Text style={styles.value}>{medicalAid.option}</Text>

        <Text style={styles.label}>Member Number</Text>
        <Text style={styles.value}>{medicalAid.memberNumber}</Text>
      </View>

      {/* Menu List */}
      <View style={styles.menu}>
        <MenuItem icon="calendar-outline" text="Appointments" />
        <MenuItem icon="medical-outline" text="Medical History" />
        <MenuItem icon="medkit-outline" text="Prescriptions" />
        <MenuItem icon="document-text-outline" text="Insurance Claims" />
        <MenuItem icon="card-outline" text="Payments & Billing" />
        <MenuItem icon="notifications-outline" text="Notifications" />
        <MenuItem icon="shield-checkmark-outline" text="Privacy & Security" />
        <MenuItem icon="help-circle-outline" text="Support" />
        <MenuItem icon="log-out-outline" text="Logout" danger />
      </View>

      {/* Edit Profile Modal */}
      <Modal visible={editVisible} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Profile</Text>

            {/* Patient ID (locked) */}
            <Text style={styles.label}>Patient ID (locked)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: "#e0e0e0" }]}
              value={profile.patientId}
              editable={false}
            />

            {/* Full Name (locked, needs docs) */}
            <Text style={styles.label}>Full Name</Text>
            <TextInput
              style={[styles.input, { backgroundColor: "#e0e0e0" }]}
              value={profile.name}
              editable={false}
            />
            <Text style={styles.notice}>
              To update your name, please upload legal documents (Home Affairs
              record, affidavit, etc.)
            </Text>

            {/* Email (editable) */}
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
            />
            <Text style={styles.notice}>
              Changing your email will update your login details.
            </Text>

            {/* Buttons */}
            <View style={styles.btnRow}>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: "#6c757d" }]}
                onPress={() => setEditVisible(false)}
              >
                <Text style={styles.btnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, { backgroundColor: "#28a745" }]}
                onPress={handleSave}
              >
                <Text style={styles.btnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      
      {/* Edit Medical Aid Modal */}
<Modal visible={editMedicalVisible} animationType="slide" transparent>
  <View style={styles.modalBackdrop}>
    <View style={styles.modalCard}>
      <Text style={styles.modalTitle}>Edit Medical Aid</Text>

      {/* Scheme */}
      <Text style={styles.label}>Scheme</Text>
      <TextInput
        style={styles.input}
        value={scheme}
        onChangeText={setScheme}
      />

      {/* Option */}
      <Text style={styles.label}>Option</Text>
      <TextInput
        style={styles.input}
        value={option}
        onChangeText={setOption}
      />

    {/* Member Number with Scan */}
    <Text style={styles.label}>Member Number</Text>
    <View style={styles.row}>
    <TextInput
        style={[styles.input, { flex: 1 }]}
        value={memberNumber}
        onChangeText={setMemberNumber}
    />
    <TouchableOpacity
        style={styles.scanBtn}
        onPress={() => {
        // Simulate scan → autofill demo data
        setScheme("Bonitas Medical Aid");
        setOption("BonSave Option");
        setMemberNumber("BON-123456789");
        }}
    >
        <Ionicons name="scan-outline" size={22} color="#fff" />
    </TouchableOpacity>
    </View>
    <Text style={styles.notice}>
    Tap scan to capture card details automatically.
    </Text>

      {/* Buttons */}
      <View style={styles.btnRow}>
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: "#6c757d" }]}  
          onPress={() => setEditMedicalVisible(false)}
        >
          <Text style={styles.btnText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: "#28a745" }]}
          onPress={() => {
            // Save updates
            setEditMedicalVisible(false);
          }}
        >
          <Text style={styles.btnText}>Save</Text>
        </TouchableOpacity>
      </View>
    </View>
  </View>
</Modal>

    </ScrollView>
  );
}

function MenuItem({
  icon,
  text,
  danger,
}: {
  icon: any;
  text: string;
  danger?: boolean;
}) {
  return (
    <TouchableOpacity style={styles.menuItem}>
      <Ionicons
        name={icon}
        size={22}
        color={danger ? "#e74c3c" : "#f1f1f1"}
        style={{ width: 28 }}
      />
      <Text style={[styles.menuText, danger && { color: "#e74c3c" }]}>
        {text}
      </Text>
      <Ionicons name="chevron-forward" size={18} color="#888" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#030407ff" },

  // Header
  headerCard: {
    backgroundColor: "#0e1218ff",
    alignItems: "center",
    paddingTop: 60,
    paddingBottom: 24,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#36458a",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  avatarText: { color: "#fff", fontSize: 28, fontWeight: "700" },
  name: { color: "#fff", fontSize: 20, fontWeight: "700" },
  subText: { color: "#aaa", fontSize: 13, marginBottom: 16 },
  headerBtns: { flexDirection: "row", gap: 10 },
  btnOutline: {
    borderWidth: 1,
    borderColor: "#ffffffff",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  btnOutlineText: { color: "#ffffffff", fontWeight: "600" },
  btnFilled: {
    backgroundColor: "#0e1218ff",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "#ffffffff",
  },
  btnFilledText: { color: "#ffffffff", fontWeight: "600" },

  // Medical Aid
  card: {
    backgroundColor: "#0e1218ff",
    borderRadius: 14,
    padding: 18,
    margin: 16,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  cardTitle: { color: "#fff", fontSize: 16, fontWeight: "700" },
  label: { color: "#bbb", fontSize: 12, marginTop: 6 },
  value: { color: "#fff", fontSize: 15, fontWeight: "600" },

  // Menu
  menu: {
    marginTop: 8,
    backgroundColor: "#0e1218ff",
    borderRadius: 14,
    margin: 16,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#2d3b4f",
  },
  menuText: {
    flex: 1,
    fontSize: 15,
    color: "#f1f1f1",
    fontWeight: "500",
  },

  // Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: "#00000088",
    justifyContent: "center",
    alignItems: "center",
  },
  modalCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    width: "90%",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    fontSize: 15,
  },
  notice: {
    fontSize: 12,
    color: "#666",
    marginBottom: 14,
  },
  btnRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  btn: {
    flex: 1,
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
    marginHorizontal: 5,
  },
  btnText: {
    color: "#fff",
    fontWeight: "600",
  },
});
