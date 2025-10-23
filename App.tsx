
// import React from 'react';
// import { NavigationContainer } from '@react-navigation/native';
// import { createNativeStackNavigator } from '@react-navigation/native-stack';
// import HomeScreen from './app/HomeScreen';
// import CreateTaskScreen from './app/CreateTaskScreen';
// import { RootStackParamList } from './app/types';


// const Stack = createNativeStackNavigator<RootStackParamList>();

// export default function App() {
//   return (
//     <NavigationContainer>
//       <Stack.Navigator
//         initialRouteName="Home"
//         screenOptions={{ headerShown: false }}
//       >
//         <Stack.Screen name="Home" component={HomeScreen} />
//         <Stack.Screen name="Create" component={CreateTaskScreen} />
//       </Stack.Navigator>
//     </NavigationContainer>
//   );
// }



import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as SplashScreen from 'expo-splash-screen';
import HomeScreen from './app/HomeScreen';
import CreateTaskScreen from './app/CreateTaskScreen';
import DetailTaskScreen from './app/DetailTaskScreen';
import EditTaskScreen from './app/EditTaskScreen';
import { RootStackParamList } from './app/types';


const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  useEffect(() => {
    const hideSplash = async () => {
      // kasih sedikit delay biar tampilan stabil
      await new Promise(resolve => setTimeout(resolve, 500));
      await SplashScreen.hideAsync();
      console.log('✅ Splash screen hidden');
    };
    hideSplash();
  }, []);

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="Home"
        screenOptions={{ headerShown: false }}
      >
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Create" component={CreateTaskScreen} />
        <Stack.Screen name="Detail" component={DetailTaskScreen} />
        <Stack.Screen name="Edit" component={EditTaskScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

