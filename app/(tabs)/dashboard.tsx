import { useState } from 'react';
import { Button, FlatList, StyleSheet, Text, TextInput, View } from 'react-native';

export default function DashboardScreen() {
  const [symptom, setSymptom] = useState('');
  const [consultations, setConsultations] = useState<string[]>([]);

  const handleLogSymptom = () => {
    if (!symptom.trim()) return;
    setConsultations([{ notes: symptom }, ...consultations]);
    setSymptom('');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Patient Dashboard</Text>
      <TextInput
        placeholder="Enter symptom..."
        value={symptom}
        onChangeText={setSymptom}
        style={styles.input}
      />
      <Button title="Log Symptom" onPress={handleLogSymptom} />

      <FlatList
        data={consultations}
        keyExtractor={(item, index) => index.toString()}
        renderItem={({ item }) => (
          <Text style={styles.logItem}>• {item.notes}</Text>
        )}
        style={{ marginTop: 20 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  title: { fontSize: 22, fontWeight: 'bold', marginBottom: 20 },
  input: { borderWidth: 1, padding: 10, marginBottom: 12, borderRadius: 5 },
  logItem: { fontSize: 16, marginVertical: 4 }
});
