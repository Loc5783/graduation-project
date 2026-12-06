#pragma once
// Cam bien bep (MQ-2, DHT11, coi, TFT) chay chung tren ESP AI Nha. Code: src/kitchen_sensor.cpp

void kitchenBegin();       // goi som trong setup(): khoi dong cam bien, coi, TFT va task rieng cua cam bien bep
void kitchenStartMqtt();   // goi sau khi AI Nha da bat Wi-Fi: mo ket noi MQTT rieng cho home/environment-sensor/*
