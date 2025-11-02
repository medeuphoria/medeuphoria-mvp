// FooterNav.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

const FooterNav = () => {
  const router = useRouter();

  return (
    <View style={styles.footer}>
      {/* Home */}
      <TouchableOpacity
        style={styles.navItem}
        onPress={() => router.push("/patientDashboard")}
      >
        <Ionicons name="home-outline" size={22} color="#fff" />
        <Text style={styles.navText}>Home</Text>
      </TouchableOpacity>

      {/* Symptoms */}
      <TouchableOpacity
        style={styles.navItem}
        onPress={() => router.push("/symptoms")}
      >
        <Ionicons name="medkit-outline" size={22} color="#fff" />
        <Text style={styles.navText}>Symptoms</Text>
      </TouchableOpacity>

      {/* Central "Consult" button */}
      <TouchableOpacity
        style={styles.consultButton}
        onPress={() => router.push("/consultations")}
      >
        <Ionicons name="videocam-outline" size={30} color="#fff" />
      </TouchableOpacity>

      {/* Profile */}
      <TouchableOpacity
        style={styles.navItem}
        onPress={() => router.push("/patientProfile")}
      >
        <Ionicons name="person-outline" size={22} color="#fff" />
        <Text style={styles.navText}>Profile</Text>
      </TouchableOpacity>

      {/* Notifications */}
      <TouchableOpacity
        style={styles.navItem}
        onPress={() => router.push("/notifications")}
      >
        <Ionicons name="notifications-outline" size={22} color="#fff" />
        <Text style={styles.navText}>Alerts</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  footer: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    backgroundColor: "#131222ff",
    borderTopWidth: 1,
    // borderTopColor: "#e0e0e0",
    paddingVertical: 10,
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 70,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 6,
  },
  navItem: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },
  navText: {
    fontSize: 11,
    color: "#ffffffff",
    marginTop: 2,
    fontWeight: "500",
  },
  consultButton: {
    backgroundColor: "#36458aff",
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 4,
    borderColor: "#000000ff",
    alignItems: "center",
    justifyContent: "center",
    marginTop: -30, // bulges out of footer
    shadowColor: "#000",
    // shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.55,
    shadowRadius: 6,
    elevation: 8,
  },
});

export default FooterNav;
